// Local/CI quality gate. No writes to production, no ANEEL requests.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const layers = ['controllers', 'data', 'domain', 'middleware', 'mcp', 'routes', 'services'];
const jsFiles = dir => readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap(entry => {
  const path = `${dir}/${entry.name}`;
  return entry.isDirectory() ? jsFiles(path) : entry.isFile() && entry.name.endsWith('.js') ? [path] : [];
});
const runtime = ['app.js', ...layers.flatMap(jsFiles)].sort();
const syntax = ['index.js', ...runtime, ...['docs', 'scripts', 'test'].flatMap(jsFiles)];
const coveragePath = resolve(root, 'coverage/lcov.info');
const tapPath = resolve(root, 'coverage/test-results.tap');
const npm = process.env.npm_execpath;

function run(label, args, reportPath) {
  console.log(`\n=== ${label} ===`);
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: reportPath ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 300_000 });
  if (reportPath && result.stdout !== null) {
    writeFileSync(reportPath, result.stdout);
    process.stdout.write(result.stdout);
  }
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${label} failed (${result.status ?? result.signal})`);
}

try {
  if (!npm) throw new Error('Run this gate with npm run verify.');
  for (const file of syntax) run(`Syntax: ${file}`, ['--check', file]);
  mkdirSync(resolve(root, 'coverage'), { recursive: true });
  rmSync(coveragePath, { force: true });
  rmSync(tapPath, { force: true });
  run('Tests and coverage (runtime modules)', [
    '--experimental-test-coverage',
    '--test-coverage-exclude=test/**', '--test-coverage-exclude=scripts/**',
    '--test-coverage-lines=95', '--test-coverage-branches=93', '--test-coverage-functions=90',
    '--test-reporter=tap', '--test-reporter-destination=stdout',
    '--test-reporter=lcov', `--test-reporter-destination=${coveragePath}`,
    '--test',
  ], tapPath);
  const tap = readFileSync(tapPath, 'utf8');
  const count = name => {
    const matches = [...tap.matchAll(new RegExp(`^# ${name} (\\d+)$`, 'gm'))];
    if (matches.length !== 1) throw new Error(`Missing or ambiguous test summary: ${name}`);
    return Number(matches[0][1]);
  };
  const tests = count('tests');
  if (!tests || count('pass') !== tests || ['fail', 'cancelled', 'skipped', 'todo'].some(name => count(name) !== 0))
    throw new Error('Incomplete test run: every test must pass; skips and TODOs are not accepted');
  // Node's native reporter can omit modules never imported by a test. Do not
  // let missing runtime modules silently inflate the reported percentages.
  // index.js starts actual background jobs and is separately syntax/smoke checked.
  // docs/init.js executes in a VM and has dedicated OpenAPI tests.
  const reported = new Set(readFileSync(coveragePath, 'utf8').split(/\r?\n/)
    .filter(line => line.startsWith('SF:'))
    .map(line => relative(root, resolve(root, line.slice(3))).split(sep).join('/')));
  const missing = runtime.filter(file => !reported.has(file));
  if (missing.length) throw new Error(`Runtime modules missing from coverage: ${missing.join(', ')}`);
  console.log(`Coverage includes all ${runtime.length} application modules; report: coverage/lcov.info`);
  run('Dependency vulnerability audit (low or higher)', [npm, 'audit', '--audit-level=low']);
  console.log('\nQUALITY GATE PASSED. GitHub CI, source freshness, review and live deployment must still be confirmed separately.');
} catch (error) {
  console.error(`\nQUALITY GATE FAILED: ${error.message}`);
  process.exitCode = 1;
}
