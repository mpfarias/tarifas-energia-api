import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {Readable} from 'node:stream';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {mapAdvancedRow,parseAdvancedCSV,encodeAdvancedSnapshot,SOURCE} from '../services/advancedTariffService.js';
import {createHistoricalCollector,parseHistoricalQuery,queryHistoricalTariffs,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {saoPauloDate} from '../services/tariffModel.js';

const now='2026-12-28', cnpj='07522669000192';
const raw={DatGeracaoConjuntoDados:now,DscREH:'REH 3276/2023',SigAgente:'Neoenergia Brasília',
  NumCNPJDistribuidora:cnpj,DatInicioVigencia:'2023-10-22',DatFimVigencia:'2024-10-21',
  DscBaseTarifaria:'Tarifa de Aplicação',DscSubGrupo:'B1',DscModalidadeTarifaria:'Convencional',
  DscClasse:'Residencial',DscSubClasse:'Residencial',DscDetalhe:'Não se aplica',NomPostoTarifario:'Não se aplica',
  DscUnidadeTerciaria:'MWh',SigAgenteAcessante:'Não se aplica',VlrTUSD:'353,26',VlrTE:'412,94'};
const opts={minSourceRows:1,minTariffs:1,minDistributors:1};
const capture={date:now,generation:now};
const build=rows=>{const c=createHistoricalCollector(mapAdvancedRow,opts);rows.forEach(r=>c.add(r));return c.finish(capture);};
const query=(snapshot,params)=>queryHistoricalTariffs(snapshot,parseHistoricalQuery({cnpj,data:'2024-06-01',...params},now),SOURCE,now);
test('historical source exact CNPJ, inclusive validity, correct TE/TUSD units, preserved resolutions and no geographic inference',()=>{
  const s=build([raw,raw,{...raw,NumCNPJDistribuidora:'02341470000144'},
    {...raw,DscBaseTarifaria:'Base Econômica'},{...raw,DscDetalhe:'SCEE'},
    {...raw,DscUnidadeTerciaria:'kW',VlrTE:',00',VlrTUSD:'22,16',DscSubGrupo:'A4'},
    {...raw,DatInicioVigencia:'2024-10-22',DatFimVigencia:'2025-10-21',VlrTE:'999,99'}]);
  assert.equal(s.total,4);
  const result=query(s,{subgrupo:'B1',unidade:'R$/kWh'});
  assert.equal(result.paginacao.total,1);const r=result.dados[0];
  assert.equal(r.te,0.41294);assert.equal(r.tusd,0.35326);assert.equal(r.resolucao,raw.DscREH);
  assert.ok(!Object.hasOwn(r,'estados'));assert.ok(!Object.hasOwn(r,'referencia_estados'));
  assert.equal(query(s,{data:'2023-10-22',subgrupo:'B1'}).dados[0].te,0.41294);
  assert.equal(query(s,{data:'2024-10-21',subgrupo:'B1'}).dados[0].te,0.41294);
  assert.equal(query(s,{data:'2024-10-22',subgrupo:'B1'}).dados[0].te,0.99999);
  const demand=query(s,{unidade:'R$/kW'}).dados[0];assert.equal(demand.te,0);assert.equal(demand.tusd,22.16);
  assert.equal(query(s,{cnpj:'07.522.669/0001-92'}).paginacao.total,2);
  assert.equal(query(s,{cnpj:'11111111111111'}).situacao,'cnpj_sem_registros');
  assert.equal(query(s,{data:'2000-01-01'}).situacao,'sem_vigencia_na_data');
  assert.equal(query(s,{subgrupo:'B99'}).situacao,'sem_correspondencia_aos_filtros');
});
test('different overlapping official resolutions are retained, pagination deterministic, no extrapolation',()=>{
  const s=build([raw,{...raw,DscREH:'Other resolution',VlrTE:'-72,44'}]);
  const first=query(s,{limite:'1'}),second=query(s,{limite:'1',pagina:'2'});
  assert.equal(first.paginacao.total,2);assert.notEqual(first.dados[0].resolucao,second.dados[0].resolucao);
  assert.ok([first.dados[0].te,second.dados[0].te].includes(-0.07244));
  assert.equal(query(s,{limite:'1',pagina:'3'}).dados.length,0);
  assert.equal(queryHistoricalTariffs(s,parseHistoricalQuery({cnpj,data:'2024-06-01'},now),SOURCE,'2027-01-05'),null);
});
test('strict parameters and dates, no SQL or fuzzy lookup',()=>{
  for(const params of [{},{cnpj,data:'2024-02-30'},{cnpj,data:'2027-01-01'},{cnpj,data:'2024-6-1'},
    {cnpj:'123',data:'2024-01-01'},{cnpj,data:['2024-01-01','2024-01-02']},
    {cnpj,data:'2024-01-01',uf:'DF'},{cnpj,data:'2024-01-01',limite:'101'},
    {cnpj,data:'2024-01-01',unidade:'MWh'},{cnpj,data:'2024-01-01',classe:['a','b']}])
    assert.throws(()=>parseHistoricalQuery(params,now));
});
test('historical collector shares source stream with current tariffs and rejects invalid/incomplete imports',async()=>{
  const current={...raw,DatInicioVigencia:now,DatFimVigencia:now};
  const csv=rows=>Readable.from([Object.keys(raw).join(';')+'\n'+rows.map(r=>Object.keys(raw).map(k=>r[k]).join(';')).join('\n')+'\n']);
  const collector=createHistoricalCollector(mapAdvancedRow,opts);
  const a=await parseAdvancedCSV(csv([raw,current]),now,{minRows:1,minTariffs:1,onRow:r=>collector.add(r)});
  assert.equal(a.rows.length,1);assert.equal(collector.finish(a).total,2);
  assert.throws(()=>createHistoricalCollector(mapAdvancedRow).finish(capture),/Incomplete/);
  const capped=createHistoricalCollector(mapAdvancedRow,{...opts,maxTariffs:1});
  capped.add(raw);assert.throws(()=>capped.add(current),/capacity/);
  const invalid=createHistoricalCollector(mapAdvancedRow,opts);
  assert.throws(()=>invalid.add({...raw,VlrTE:'bad'}));
});
test('HTTP history contract and cold start availability',async()=>{
  const today=saoPauloDate();let h=build([raw]);h={...h,date:today,generation:today};
  const app=express();app.use('/tarifas',createTarifasRouter(()=>undefined,()=>h));
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const url='http://127.0.0.1:'+server.address().port+'/tarifas/historico';
  try {
    const r=await fetch(url+'?cnpj='+cnpj+'&data=2024-06-01');
    assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-csv');
    assert.equal((await r.json()).dados[0].te,0.41294);
    const missing=await fetch(url+'?cnpj='+cnpj+'&data=2000-01-01');
    assert.equal(missing.status,200);assert.equal((await missing.json()).dados.length,0);
    assert.equal((await fetch(url+'?cnpj='+cnpj)).status,400);
    h=undefined;const unavailable=await fetch(url+'?cnpj='+cnpj+'&data=2024-06-01');
    assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('retry-after'),'60');
  } finally {server.closeAllConnections();await new Promise(r=>server.close(r));}
});

test('startup snapshot validates full capture, freshness, field types and exact round-trip',()=>{
  let data=build([raw]);
  const packed={...encodeAdvancedSnapshot({...capture,rows:[...data.groups.values()].flatMap(g=>g.map(JSON.parse))}),version:1,sourceRows:1};
  const encode=p=>gzipSync(JSON.stringify(p)).toString('base64');
  const decoded=decodeHistoricalSnapshot(encode(packed),now,opts);
  assert.equal(decoded.source,'aneel-snapshot');assert.deepEqual(decoded.groups,data.groups);
  assert.equal(decodeHistoricalSnapshot(encode(packed),'2027-01-05',opts),null);
  assert.throws(()=>decodeHistoricalSnapshot('invalid',now,opts));
  const bad={...packed,records:[packed.records[0],packed.records[0]]};assert.throws(()=>decodeHistoricalSnapshot(encode(bad),now,opts));
  const actual=readFileSync(new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),'utf8');
  // Validate at the capture date to keep regression tests independent of wall-clock expiry.
  const metadata=JSON.parse((gunzipSync(Buffer.from(actual.trim(),'base64'))).toString('utf8'));
  const snapshot=decodeHistoricalSnapshot(actual,metadata.date);
  assert.ok(snapshot.total>=80000);assert.ok(snapshot.groups.size>=100);
});
