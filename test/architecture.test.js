import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import * as advanced from '../domain/advancedTariffModel.js';
import * as legacyAdvanced from '../services/advancedTariffService.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const layers=['domain','services','controllers','middleware','routes','mcp','data'];
const files=['app.js','index.js',...layers.flatMap(layer=>
  readdirSync(path.join(root,layer)).filter(name=>name.endsWith('.js')).map(name=>layer+'/'+name))];
const code=file=>readFileSync(path.join(root,file),'utf8');
// Static ESM imports/exports and literal dynamic imports; no dependency on tooling or network.
const imports=file=>[...code(file).matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"]([^'"]+)['"]/g)].map(m=>m[1]);
const resolve=(file,ref)=>path.posix.normalize(path.posix.join(path.posix.dirname(file),ref));
const layer=file=>file.split('/')[0];

test('runtime import graph resolves and has no circular dependencies',()=>{
  const graph=new Map(files.map(file=>[file,imports(file).filter(ref=>ref.startsWith('.')).map(ref=>resolve(file,ref))]));
  for(const [file,refs] of graph)for(const ref of refs)
    assert.ok(existsSync(path.join(root,ref)),file+' -> '+ref);
  const active=new Set(),done=new Set();
  function visit(file){
    assert.ok(!active.has(file),'Circular import: '+[...active,file].join(' -> '));
    if(done.has(file)||!graph.has(file))return;
    active.add(file);
    for(const dep of graph.get(file))visit(dep);
    active.delete(file);done.add(file);
  }
  for(const file of files)visit(file);
});

test('domain models do not import HTTP, upstream clients, mutable cache or filesystem',()=>{
  for(const file of files.filter(file=>layer(file)==='domain')){
    for(const ref of imports(file)){
      if(ref.startsWith('.')){
        const dep=resolve(file,ref);
        assert.ok(layer(dep)==='domain'||(layer(dep)==='data'&&dep.endsWith('.json')),file+' -> '+dep);
      }else assert.equal(ref,'node:zlib',file+' -> '+ref);
    }
    assert.doesNotMatch(code(file),/\bglobal(?:This)?\s*[.\[]|\bfetch\s*\(/,file);
  }
});

test('acquisition services do not depend on routes, controllers or MCP transport',()=>{
  for(const file of files.filter(file=>layer(file)==='services')){
    for(const ref of imports(file).filter(ref=>ref.startsWith('.')))
      assert.ok(['domain','services','data'].includes(layer(resolve(file,ref))),file+' -> '+ref);
  }
});

test('business routes only register HTTP handlers and middleware',()=>{
  for(const name of ['tarifas','distribuidoras','municipios','identificadores']){
    const file='routes/'+name+'.routes.js';
    for(const ref of imports(file)){
      if(ref.startsWith('.'))assert.ok(['controllers','middleware'].includes(layer(resolve(file,ref))),file+' -> '+ref);
      else assert.equal(ref,'express');
    }
    assert.doesNotMatch(code(file),/\bglobal(?:This)?\s*[.\[]|\breq\.|\bres\./,file);
  }
});

test('advanced provider compatibility exports refer to the domain implementation',()=>{
  assert.equal(legacyAdvanced.parseAdvancedQuery,advanced.parseAdvancedQuery);
  assert.equal(legacyAdvanced.queryAdvancedTariffs,advanced.queryAdvancedTariffs);
});

test('REST and MCP tariff adapters use shared operation orchestration rather than query models',()=>{
  for(const file of ['controllers/tarifas.controller.js','mcp/mcpTariffServer.js']){
    const refs=imports(file);
    assert.ok(refs.includes('../services/tariffOperations.js'),file);
    assert.ok(!refs.includes('../services/advancedTariffService.js'),file);
    assert.doesNotMatch(code(file),/\b(?:getAdvancedSnapshot|getHistoricalSnapshot|parseAdvancedQuery|queryHistoricalTariffs|simulateEnergySavings)\b/,file);
  }
  assert.doesNotMatch(code('services/tariffOperations.js'),/\b(?:express|McpServer|req\.|res\.)\b/);
});

// Runtime modules must never introduce application state on the global object.
test('runtime cache state is not stored on global or globalThis',()=>{
  for(const file of files)assert.doesNotMatch(code(file),/\bglobal(?:This)?\s*[.\[]/,file);
});
