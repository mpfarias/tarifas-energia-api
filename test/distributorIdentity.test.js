import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import express from 'express';
import {parseIdentifier,resolveDistributor} from '../services/distributorIdentity.js';
import {decodeAdvancedSnapshot} from '../services/advancedTariffService.js';
import {snapshotTariffs} from '../services/cacheService.js';
import {saoPauloDate} from '../services/tariffModel.js';
import {createIdentifiersRouter} from '../routes/identificadores.routes.js';

const read=name=>JSON.parse(readFileSync(new URL('../data/'+name,import.meta.url),'utf8'));
const indger=read('municipios-distribuidoras.json');
const capture=read('tarifas-avancadas-snapshot.json');
const today=capture.date;
const advanced=decodeAdvancedSnapshot(capture,today);
const residential=read('tarifas-residenciais-snapshot.json');
const legacy={date:residential.retrieved_on,rows:snapshotTariffs(today,residential)};
const resolve=value=>resolveDistributor(indger,advanced,legacy,parseIdentifier({identificador:value}),today);

test('official snapshot integrity and exact CNPJ lookup',()=>{
  for(const [cnpj] of Object.entries(indger.distribuidoras)){
    const {status,body}=resolve(cnpj);
    assert.equal(status,200);assert.equal(body.dados.cnpj,cnpj);
  }
  for(const cnpj of new Set(advanced.rows.filter(r=>r.inicio_vigencia<=today&&r.fim_vigencia>=today).map(r=>r.cnpj))){
    assert.equal(resolve(cnpj).body.dados.tarifa_vigente_disponivel,true);
  }
});
test('observed Dec 2026 alias examples, legal names, CNPJ, and legacy slugs',()=>{
  const cnpj='02341470000144', other='78274610000170', unknown='89435598000155';
  const fixture={...indger,distribuidoras:{[cnpj]:['Roraima Energia','RORAIMA ENERGIA S.A.'],[other]:['Ceprag','COOPERATIVA DE ELETRICIDADE PRAIA GRANDE']}};
  const row={cnpj,distribuidora:'Âmbar Roraima',inicio_vigencia:today,fim_vigencia:today,slug:'ambar-roraima'};
  const a={...advanced,rows:[row,{...row,cnpj:unknown,distribuidora:'Não Informado',slug:'nao-informado'}]};
  const l={date:today,rows:a.rows};
  const lookup=value=>resolveDistributor(fixture,a,l,parseIdentifier({identificador:value}),today);
  for(const name of ['Roraima Energia','Âmbar Roraima','AMBAR-RORAIMA','02.341.470/0001-44','02341470000144','RORAIMA ENERGIA S.A.']){
    const {status,body}=lookup(name);
    assert.equal(status,200,name);assert.equal(body.dados.cnpj,cnpj);
    assert.ok(body.dados.aliases.some(a=>a.nome==='Âmbar Roraima'));
    assert.equal(body.dados.tarifa_vigente_disponivel,true);
    assert.deepEqual(body.dados.slugs_legados,['ambar-roraima']);
  }
  assert.equal(lookup('Ceprag').body.dados.tarifa_vigente_disponivel,false);
  assert.equal(lookup('Ceprag').body.dados.slugs_legados.length,0);
  assert.equal(lookup('Não Informado').status,404);
  assert.equal(lookup('Roraima').status,404);
  assert.equal(lookup('00000000000000').status,404);
});
test('input validation and source freshness',()=>{
  for(const invalid of [{},{identificador:['a','b']},{identificador:'  '},{identificador:'123'},{identificador:'12.345/0001-00'},{identificador:'name',other:'1'},{identificador:'x'.repeat(257)},{identificador:'a\n'}])
    assert.throws(()=>parseIdentifier(invalid));
  const id=parseIdentifier({identificador:'Roraima Energia'});
  assert.equal(resolveDistributor(indger,undefined,legacy,id,today).status,503);
  assert.equal(resolveDistributor(indger,{...advanced,date:'2000-01-01'},legacy,id,today).status,503);
  assert.deepEqual(resolveDistributor(indger,advanced,{...legacy,date:'2000-01-01'},id,today).body.dados.slugs_legados,[]);
});
test('multiple CNPJs for normalized names and slugs never select an arbitrary distributor',()=>{
  const ids=['00000000000001','00000000000002'];
  const fixture={...indger,distribuidoras:{[ids[0]]:['Ábc Ltda','One'],[ids[1]]:['ABC-LTDA','Two']}};
  const rows=ids.map(cnpj=>({cnpj,distribuidora:'ABC LTDA',inicio_vigencia:today,fim_vigencia:today,slug:'abc-ltda'}));
  const a={...advanced,rows}, l={date:today,rows};
  const result=resolveDistributor(fixture,a,l,parseIdentifier({identificador:'abc-ltda'}),today);
  assert.equal(result.status,409);assert.deepEqual(result.body.candidatos.map(r=>r.cnpj),ids);
  assert.ok(result.body.candidatos.every(r=>r.slugs_legados.length===0));
  assert.equal(resolveDistributor(fixture,a,l,{cnpj:ids[1]},today).body.dados.cnpj,ids[1]);
});
test('HTTP status validation, source metadata and mount path',async()=>{
  const now=saoPauloDate();
  let a={date:now,generation:now,source:'aneel-snapshot',rows:[{cnpj:'02341470000144',distribuidora:'Âmbar Roraima',inicio_vigencia:now,fim_vigencia:now}]};
  const app=express();app.use('/identificadores',createIdentifiersRouter(()=>a,()=>({rows:[]})));
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const url='http://127.0.0.1:'+server.address().port+'/identificadores/distribuidoras';
  try {
    const r=await fetch(url+'?identificador=02341470000144');
    assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');
    assert.equal((await r.json()).dados.cnpj,'02341470000144');
    for(const suffix of ['','?identificador=a&identificador=b','?identificador[x]=a','?identificador=123'])assert.equal((await fetch(url+suffix)).status,400);
    assert.equal((await fetch(url+'?identificador=nonexistent')).status,404);
    a=undefined;const unavailable=await fetch(url+'?identificador=Roraima');
    assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('retry-after'),'60');
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
