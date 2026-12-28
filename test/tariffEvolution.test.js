import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHistoricalCollector,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';
import {parseEvolutionQuery,queryTariffEvolution} from '../services/tariffEvolutionModel.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {saoPauloDate} from '../services/tariffModel.js';
import {SOURCE} from '../services/advancedTariffService.js';

const today='2026-12-28',cnpj='07522669000192';
const row={distribuidora:'Neoenergia Brasília',cnpj,classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',
  modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh',te:0.41294,tusd:0.35326,
  inicio_vigencia:'2024-01-01',fim_vigencia:'2024-03-31',resolucao:'REH A'};
const params={cnpj,data_inicio:'2024-02-28',data_fim:'2024-04-02',classe:'Residencial',subclasse:'Residencial',
  subgrupo:'B1',modalidade:'Convencional',posto:'Nao se aplica',unidade:'R$/kWh'};
const snapshot=rows=>{const c=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});rows.forEach(r=>c.add(r));return c.finish({date:today,generation:today});};
const query=(s,p={})=>queryTariffEvolution(s,parseEvolutionQuery({...params,...p},today),SOURCE,today);

test('chronological clipped intervals, exact category and CNPJ, inclusive leap day, stable pagination',()=>{
  const s=snapshot([row,row,{...row,inicio_vigencia:'2024-04-01',fim_vigencia:'2025-03-31',te:0.39062,resolucao:'REH B'},
    {...row,subclasse:'Baixa Renda'},{...row,unidade:'R$/kW'},{...row,cnpj:'02341470000144'}]);
  const a=query(s,{limite:'1'}),b=query(s,{limite:'1',pagina:'2'});
  assert.equal(a.paginacao.total,2);assert.deepEqual(a.cobertura,b.cobertura);
  assert.equal(a.dados[0].inicio_vigencia,'2024-01-01');assert.equal(a.dados[0].inicio_intervalo,'2024-02-28');
  assert.equal(a.dados[0].fim_intervalo,'2024-03-31');assert.equal(b.dados[0].inicio_intervalo,'2024-04-01');
  assert.equal(b.dados[0].fim_vigencia,'2025-03-31');assert.equal(b.dados[0].fim_intervalo,'2024-04-02');
  assert.deepEqual(a.cobertura,{dias_solicitados:35,dias_sem_registro:0,dias_com_um_registro:35,
    dias_com_multiplos_registros:0,lacunas:[],sobreposicoes:[]});
  assert.equal(query(s,{cnpj:'07.522.669/0001-92'}).paginacao.total,2);
  assert.equal(query(s,{limite:'1',pagina:'3'}).dados.length,0);
});
test('gaps and overlaps are reported across full range without inventing or choosing a rate',()=>{
  const s=snapshot([{...row,inicio_vigencia:'2024-01-02',fim_vigencia:'2024-01-04'},
    {...row,inicio_vigencia:'2024-01-03',fim_vigencia:'2024-01-05',resolucao:'REH B'},
    {...row,inicio_vigencia:'2024-01-07',fim_vigencia:'2024-01-07',resolucao:'REH C'}]);
  let r=query(s,{data_inicio:'2024-01-01',data_fim:'2024-01-08',limite:'1'});
  assert.equal(r.paginacao.total,3);assert.deepEqual(r.cobertura,{dias_solicitados:8,dias_sem_registro:3,
    dias_com_um_registro:3,dias_com_multiplos_registros:2,
    lacunas:[{inicio:'2024-01-01',fim:'2024-01-01'},{inicio:'2024-01-06',fim:'2024-01-06'},{inicio:'2024-01-08',fim:'2024-01-08'}],
    sobreposicoes:[{inicio:'2024-01-03',fim:'2024-01-04'}]});
});
test('missing CNPJ, category or validity and stale snapshots',()=>{
  const s=snapshot([row]);
  assert.equal(query(s,{cnpj:'00000000000000'}).situacao,'cnpj_sem_registros');
  assert.equal(query(s,{modalidade:'Branca'}).situacao,'sem_correspondencia_aos_filtros');
  const empty=query(s,{data_inicio:'2020-01-01',data_fim:'2020-01-01'});
  assert.equal(empty.situacao,'sem_vigencia_no_intervalo');assert.equal(empty.cobertura.dias_sem_registro,1);
  assert.deepEqual(empty.dados,[]);
  assert.equal(query(undefined),null);
  assert.equal(queryTariffEvolution(s,parseEvolutionQuery(params,today),SOURCE,'2027-01-05'),null);
});
test('strict required dimensions, repeated fields, invalid ranges, dates and units',()=>{
  const {posto,...missing}=params;
  for(const p of [missing,{...params,data_inicio:'2024-02-30'},{...params,data_fim:'2027-01-01'},
    {...params,data_fim:'2023-01-01'},{...params,data_inicio:['2024-02-28','2024-03-01']},
    {...params,unidade:'MWh'},{...params,classe:' '},{...params,data:'2024-02-28'},
    {...params,uf:'DF'},{...params,limite:'101'},{...params,cnpj:'123'}])
    assert.throws(()=>parseEvolutionQuery(p,today));
});
test('complete committed source: point and range agree for the documented sample',()=>{
  const encoded=readFileSync(new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),'utf8');
  const meta=JSON.parse(gunzipSync(Buffer.from(encoded.trim(),'base64')).toString('utf8'));
  const s=decodeHistoricalSnapshot(encoded,meta.date);
  const p={...params,data_inicio:'2024-06-01',data_fim:'2025-05-31'};
  const result=queryTariffEvolution(s,parseEvolutionQuery(p,meta.date),SOURCE,meta.date);
  assert.equal(result.paginacao.total,2);assert.equal(result.dados[0].te,0.41294);
  assert.equal(result.dados[0].tusd,0.35326);assert.equal(result.dados[1].te,0.39062);assert.equal(result.dados[1].tusd,0.35274);
  assert.equal(result.cobertura.dias_com_um_registro,365);
});
test('HTTP range route validates, returns provenance, missing data and stale cache without changing history',async()=>{
  const date=saoPauloDate();let s={...snapshot([row]),date,generation:date,source:'aneel-snapshot'};
  const app=express();app.use('/tarifas',createTarifasRouter(()=>undefined,()=>s));
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port+'/tarifas';
  const u=base+'/evolucao?'+new URLSearchParams(params);
  try{
    const r=await fetch(u);assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');
    assert.equal((await r.json()).dados.length,1);
    assert.equal((await fetch(u+'&posto=Ponta')).status,400);
    assert.equal((await fetch(base+'/historico?cnpj='+cnpj+'&data=2024-02-28')).status,200);
    s=undefined;const unavailable=await fetch(u);assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('retry-after'),'60');
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
