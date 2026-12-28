import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHistoricalCollector,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';
import {parseComparisonQuery,queryTariffComparison} from '../services/tariffComparisonModel.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {saoPauloDate} from '../services/tariffModel.js';
import {SOURCE} from '../services/advancedTariffService.js';

const today='2026-12-28',a='07522669000192',b='02341470000144';
const row={distribuidora:'A',cnpj:a,classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',
  modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh',te:0.39062,tusd:0.35274,
  inicio_vigencia:'2024-10-22',fim_vigencia:'2025-10-21',resolucao:'REH A'};
const other={...row,cnpj:b,distribuidora:'B',te:0.3202,tusd:0.34041};
const params={cnpjs:a+','+b,data:'2025-01-01',classe:'Residencial',subclasse:'Residencial',
  subgrupo:'B1',modalidade:'Convencional',posto:'Nao se aplica',unidade:'R$/kWh'};
const snapshot=rows=>{const c=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});rows.forEach(r=>c.add(r));return c.finish({date:today,generation:today});};
const query=(s,p={})=>queryTariffComparison(s,parseComparisonQuery({...params,...p},today),SOURCE,today);

test('comparison preserves order, exact CNPJs, six dimensions and sums signed components only',()=>{
  const s=snapshot([row,row,other,{...other,unidade:'R$/kW'},{...other,subclasse:'Baixa Renda'},
    {...other,classe:'Industrial'},{...other,posto:'Ponta'},{...other,modalidade:'Branca'},
    {...other,subgrupo:'B2'},{...other,fim_vigencia:'2024-12-31'}]);
  const r=query(s,{cnpjs:b+',07.522.669/0001-92'});
  assert.deepEqual(r.dados.map(x=>x.cnpj),[b,a]);
  assert.deepEqual(r.dados.map(x=>x.te_tusd),[0.66061,0.74336]);
  assert.deepEqual(r.resumo,{solicitadas:2,com_tarifa_unica:2,sem_registro:0,ambiguas:0});
  assert.equal(r.comparacao_completa,true);assert.equal(r.fonte.vigencia_em,params.data);
  assert.equal(r.dados[1].tarifa.resolucao,'REH A');
  const kW=query(snapshot([{...row,unidade:'R$/kW',te:0,tusd:12.3},{...other,unidade:'R$/kW',te:-0.1,tusd:0.3}]),{unidade:'R$/kW'});
  assert.deepEqual(kW.dados.map(x=>x.te_tusd),[12.3,0.2]);
});
test('missing CNPJ, no validity, category mismatch and competing resolutions are not priced',()=>{
  const s=snapshot([row,{...row,te:0.4,resolucao:'REH C'},
    {...other,classe:'Industrial'},{...other,cnpj:'11111111111111',fim_vigencia:'2024-12-31'}]);
  const r=query(s,{cnpjs:[a,b,'11111111111111','00000000000000'].join(',')});
  assert.deepEqual(r.dados.map(x=>x.situacao),['multiplos_registros','sem_correspondencia_aos_filtros','sem_vigencia_na_data','cnpj_sem_registros']);
  assert.deepEqual(r.dados.map(x=>x.registros_correspondentes),[2,0,0,0]);
  assert.ok(r.dados.every(x=>x.tarifa===null&&x.te_tusd===null));
  assert.equal(r.comparacao_completa,false);
  assert.deepEqual(r.resumo,{solicitadas:4,com_tarifa_unica:0,sem_registro:3,ambiguas:1});
  const partial=query(snapshot([row]),{cnpjs:a+','+b});
  assert.equal(partial.resumo.com_tarifa_unica,1);assert.equal(partial.comparacao_completa,false);
});
test('inclusive boundary and seven-day freshness rules',()=>{
  const s=snapshot([row,other]);
  for(const data of [row.inicio_vigencia,row.fim_vigencia])assert.equal(query(s,{data}).comparacao_completa,true);
  for(const data of ['2024-10-21','2025-10-22'])assert.equal(query(s,{data}).resumo.sem_registro,2);
  assert.equal(query(undefined),null);
  assert.equal(queryTariffComparison(s,parseComparisonQuery(params,today),SOURCE,'2027-01-05'),null);
  assert.equal(queryTariffComparison(s,parseComparisonQuery(params,today),SOURCE,'2026-12-27'),null);
});
test('rejects duplicates, missing dimensions, unknown fields, repeated parameters and oversized lists',()=>{
  const {posto,...missing}=params;
  const many=Array.from({length:11},(_,i)=>String(i).padStart(14,'0')).join(',');
  for(const p of [missing,{...params,cnpjs:a},{...params,cnpjs:a+',07.522.669/0001-92'},
    {...params,cnpjs:[a,b]},{...params,cnpjs:many},{...params,cnpjs:a+',123'},
    {...params,cnpjs:a+','+b+','},{...params,cnpjs:a+',\n'+b},{...params,data:'2025-02-30'},
    {...params,data:'2027-01-01'},{...params,unidade:'MWh'},{...params,classe:' '},
    {...params,posto:['Ponta','Fora ponta']},{...params,limite:'1'},{...params,cnpj:a}])
    assert.throws(()=>parseComparisonQuery(p,today));
  assert.equal(parseComparisonQuery({...params,cnpjs:many.split(',').slice(0,10).join(',')},today).length,10);
});
test('documented comparison matches the committed official historical snapshot',()=>{
  const encoded=readFileSync(new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),'utf8');
  const meta=JSON.parse(gunzipSync(Buffer.from(encoded.trim(),'base64')).toString('utf8'));
  const s=decodeHistoricalSnapshot(encoded,meta.date);
  const r=queryTariffComparison(s,parseComparisonQuery(params,meta.date),SOURCE,meta.date);
  assert.deepEqual(r.dados.map(x=>x.te_tusd),[0.74336,0.66061]);assert.equal(r.comparacao_completa,true);
  assert.deepEqual(r.dados.map(x=>x.tarifa.te),[0.39062,0.3202]);
  assert.deepEqual(r.dados.map(x=>x.tarifa.tusd),[0.35274,0.34041]);
});
test('HTTP comparison route preserves provenance, validation, partial results and existing history',async()=>{
  const date=saoPauloDate();let s={...snapshot([row,other]),date,generation:date,source:'aneel-snapshot'};
  const app=express();app.use('/tarifas',createTarifasRouter(()=>undefined,()=>s));
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port+'/tarifas';
  const u=base+'/comparacao?'+new URLSearchParams(params);
  try{
    const r=await fetch(u);assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');
    assert.equal(r.headers.get('x-tariff-data-date'),date);assert.equal((await r.json()).comparacao_completa,true);
    assert.equal((await fetch(u+'&posto=Ponta')).status,400);
    const p=await fetch(base+'/comparacao?'+new URLSearchParams({...params,cnpjs:a+',00000000000000'}));
    assert.equal(p.status,200);assert.equal((await p.json()).comparacao_completa,false);
    assert.equal((await fetch(base+'/historico?cnpj='+a+'&data=2025-01-01')).status,200);
    s=undefined;const unavailable=await fetch(u);assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('retry-after'),'60');
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
