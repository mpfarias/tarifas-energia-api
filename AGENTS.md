# Engineering quality gates — Brazilian Electricity Tariffs API

This repository is a public read-only data API, not a device-control system or UI application. Work on one agreed stage at a time; finish its validation before starting the next. Preserve REST and MCP compatibility unless a versioned breaking change is explicitly agreed. Never introduce a public cache refresh operation.

## Before implementation

- Inspect current main, existing PRs, recent CI, architecture, API contracts and the deployed revision. Record the baseline and reproduce relevant failures before changing code.
- Define the scope, expected behavior, risks and rollback. Use official primary ANEEL sources for tariff/flag data. Validate distributor, category, TE/TUSD, units, dates and provenance; never treat regulated rates as final tax-inclusive bills or invent missing values.
- Run `npm ci --ignore-scripts` with Node.js 22 and `npm run verify`. Investigate failures and do not advance past a failed gate. Keep tests and historical evidence; do not weaken assertions or thresholds to make a change pass.

## Before opening or merging a PR

- Keep code changes minimal and reversible, preserve identifiers, errors, status codes, pagination and response schemas. Review the complete diff for unintended behavior, exposure, data changes and layer violations. New or changed behavior requires relevant tests and both README files in the same PR; update OpenAPI and examples for public contract changes.
- Run `npm run verify` (syntax, unit/integration/regression tests, architecture, data fixtures, REST/MCP/OpenAPI and README parity, failure/concurrency and a bounded local performance smoke, coverage, dependency audit). Reject skipped or TODO tests; inspect `coverage/test-results.tap` and uncovered lines and critical branches in `coverage/lcov.info`; current measured floor is 95% lines, 93% branches, 90% functions for loaded application modules. No new unmeasured runtime module is allowed. Startup `index.js` and Swagger browser script have separate syntax/behavior checks; the coverage percentages are not a claim of full code coverage. Add meaningful tests for critical gaps; explicitly document outstanding risks. Never perform load/exhaustion tests against production.
- Check actual GitHub Actions results for the exact PR head, including the quality gate and CodeQL. Inspect security findings, not merely workflow status. No merge on failed/incomplete checks or material unresolved risk; honor branch protections. A successful dependency scan is not a guarantee of security. Review current official source freshness separately from frozen test fixtures.

## After merge and deploy

- Confirm the exact merged main SHA and successful CI for that revision. Check Render deployment history for the same full SHA and live status; do not infer deployment from CI or trigger duplicate deployments. Only use the existing authorized energy service.
- Run `npm run verify:production` from the verified revision. It exercises documented REST and MCP operations, schemas, reference calculations, validation and Swagger without triggering a cache refresh. Check recent service logs for unexpected errors. A changed official historical reference requires independent ANEEL verification and a reviewed fixture update, not bypassing the check.
- Record actual commands, results, coverage, CI/PR links, commit, deploy ID, endpoint outcomes, risks and unresolved checks. Never claim a test, scan, data audit or deployment that was not executed. If access or evidence is missing, stop at that gate and identify the blocker. Advance only when all relevant mandatory checks are confirmed.

## Português

Concluir uma etapa antes de iniciar outra. Validar arquitetura, contratos, cálculos, dados da ANEEL, segurança, erros, cache, concorrência, cobertura e documentação bilíngue. Executar `npm run verify` antes do PR, conferir CI e CodeQL no commit correto e, após a implantação confirmada no Render, executar `npm run verify:production` e revisar os logs. Não reduzir a cobertura ou enfraquecer testes para fazer uma alteração passar, não realizar carga em produção e não inventar dados ou resultados. Registrar evidências e bloquear o avanço diante de falhas ou verificações obrigatórias pendentes.
