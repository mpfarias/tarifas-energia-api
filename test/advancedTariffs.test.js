import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import express from 'express';
import { mapAdvancedRow, parseAdvancedCSV, parseAdvancedQuery, queryAdvancedTariffs } from '../services/advancedTariffService.js';
import { createTarifasRouter } from '../routes/tarifas.routes.js';
import { saoPauloDate } from '../services/tariffModel.js';

const today = '2026-12-28';
const raw = {
  DatGeracaoConjuntoDados:today,DscREH:'REH test',SigAgente:'Neoenergia Brasília',
  NumCNPJDistribuidora:'07522669000192',DatInicioVigencia:'2026-10-22',DatFimVigencia:'2027-10-21',
  DscBaseTarifaria:'Tarifa de Aplicação',DscSubGrupo:'B1',DscModalidadeTarifaria:'Branca',
  DscClasse:'Residencial',DscSubClasse:'Residencial',DscDetalhe:'Não se aplica',NomPostoTarifario:'Ponta',
  DscUnidadeTerciaria:'MWh',SigAgenteAcessante:'Não se aplica',VlrTUSD:'866,90',VlrTE:'574,83'
};
const csv = rows => Readable.from([Object.keys(raw).join(';')+'\n'+rows.map(r=>Object.keys(raw).map(k=>r[k]).join(';')).join('\n')+'\n']);
const options = {minRows:1,minTariffs:1};
test('official tariff amounts, independent energy and demand units, exact CNPJ coverage',()=>{
  const r=mapAdvancedRow(raw);
  assert.equal(r.te,0.57483);assert.equal(r.tusd,0.8669);assert.equal(r.unidade,'R$/kWh');
  assert.deepEqual(r.estados,['DF']);
  const demand=mapAdvancedRow({...raw,DscUnidadeTerciaria:'kW',VlrTE:',00',VlrTUSD:'22,16'});
  assert.equal(demand.te,0);assert.equal(demand.tusd,22.16);assert.equal(demand.unidade,'R$/kW');
  assert.equal(mapAdvancedRow({...raw,VlrTE:'-72,44'}).te,-0.07244);
  assert.equal(mapAdvancedRow({...raw,DscDetalhe:'SCEE'}),null);
  assert.equal(mapAdvancedRow({...raw,DscBaseTarifaria:'Base Econômica'}),null);
  assert.equal(mapAdvancedRow({...raw,SigAgenteAcessante:'Other'}),null);
  assert.equal(mapAdvancedRow({...raw,DscModalidadeTarifaria:'Geração'}),null);
  assert.throws(()=>mapAdvancedRow({...raw,VlrTE:'invalid'}));
});
test('streaming import rejects incomplete/schema/date failures and deduplicates exact records',async()=>{
  const s=await parseAdvancedCSV(csv([raw,raw,{...raw,NomPostoTarifario:'Fora ponta'}]),today,options);
  assert.equal(s.rows.length,2);
  await assert.rejects(parseAdvancedCSV(csv([raw]),today,{minRows:2,minTariffs:1}),/Incomplete/);
  await assert.rejects(parseAdvancedCSV(Readable.from(['wrong;header\nx;y']),today,options),/schema/);
  await assert.rejects(parseAdvancedCSV(csv([raw,{...raw,DatGeracaoConjuntoDados:'2026-12-27'}]),today,options),/date/);
});
test('combined filters, exact category matching, pagination, validity and stale data',async()=>{
  const s=await parseAdvancedCSV(csv([raw,{...raw,NomPostoTarifario:'Fora ponta'},
    {...raw,DatInicioVigencia:'2027-01-01',NomPostoTarifario:'Intermediário'},
    {...raw,DatFimVigencia:'2026-12-27'}]),today,options);
  const q=parseAdvancedQuery({uf:'df',distribuidora:'BRASILIA',classe:'residencial',modalidade:'branca',subgrupo:'b1',limite:'1'});
  const a=queryAdvancedTariffs(s,q,today), b=queryAdvancedTariffs(s,{...q,pagina:2},today);
  assert.equal(a.paginacao.total,2);assert.equal(a.dados.length,1);assert.notEqual(a.dados[0].posto,b.dados[0].posto);
  assert.equal(queryAdvancedTariffs(s,q,'2027-01-01').paginacao.total,3);
  assert.equal(queryAdvancedTariffs(s,q,'2027-01-05'),null);
  assert.equal(queryAdvancedTariffs(s,parseAdvancedQuery({classe:'missing'}),today).paginacao.total,0);
  for(const invalid of [{uf:'XX'},{limite:'101'},{pagina:'0'},{pagina:'1.2'},{classe:['a','b']},{unidade:'MWh'},{unknown:'x'}])
    assert.throws(()=>parseAdvancedQuery(invalid));
});
test('HTTP contract: valid page, no matches, invalid input, independent cache and unavailable response',async()=>{
  const now=saoPauloDate();
  const row=mapAdvancedRow({...raw,DatInicioVigencia:now,DatFimVigencia:now});
  let snapshot={rows:[row],date:now,generation:now};
  const app=express();app.use('/tarifas',createTarifasRouter(()=>snapshot));
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const url='http://127.0.0.1:'+server.address().port+'/tarifas/filtro';
  try {
    const ok=await fetch(url+'?uf=DF&modalidade=Branca');assert.equal(ok.status,200);
    assert.equal(ok.headers.get('x-tariff-source'),'aneel-csv');assert.equal((await ok.json()).dados.length,1);
    assert.equal((await (await fetch(url+'?uf=SP')).json()).paginacao.total,0);
    for(const q of ['?uf=XX','?limite=101','?classe=a&classe=b','?classe[x]=x','?__proto__=x'])
      assert.equal((await fetch(url+q)).status,400);
    snapshot=undefined;const unavailable=await fetch(url);
    assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('retry-after'),'60');
  } finally { await new Promise(r=>server.close(r)); }
});

test('official advanced snapshot supports cold startup, matches exact capture and expires',async()=>{
  const {readFileSync}=await import('node:fs');
  const {decodeAdvancedSnapshot,encodeAdvancedSnapshot}=await import('../services/advancedTariffService.js');
  const capture=JSON.parse(readFileSync(new URL('../data/tarifas-avancadas-snapshot.json',import.meta.url)));
  const s=decodeAdvancedSnapshot(capture,capture.date);
  assert.ok(s);assert.equal(s.source,'aneel-snapshot');
  assert.deepEqual(encodeAdvancedSnapshot(s),capture);
  const q=parseAdvancedQuery({uf:'DF',subgrupo:'B1',subclasse:'Residencial',modalidade:'Branca'});
  assert.ok(queryAdvancedTariffs(s,q,capture.date).dados.length>0);
  const stale=new Date(Date.parse(capture.date)+8*86400000).toISOString().slice(0,10);
  assert.equal(decodeAdvancedSnapshot(capture,stale),null);
  assert.equal(decodeAdvancedSnapshot({...capture,records:[]},capture.date),null);
});
