import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHistoricalCollector,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';
import {parseWhiteTariffQuery,simulateWhiteTariff} from '../services/whiteTariffModel.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {saoPauloDate} from '../services/tariffModel.js';
import {SOURCE} from '../services/advancedTariffService.js';

const today='2026-12-28',cnpj='07522669000192';
const base={distribuidora:'A',cnpj,classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',
  unidade:'R$/kWh',inicio_vigencia:'2024-10-22',fim_vigencia:'2025-10-21',resolucao:'REH A'};
const rows=[
 {...base,modalidade:'Branca',posto:'Ponta',te:0.60708,tusd:0.65422},
 {...base,modalidade:'Branca',posto:'Intermediário',te:0.37094,tusd:0.46269},
 {...base,modalidade:'Branca',posto:'Fora ponta',te:0.37094,tusd:0.27116},
 {...base,modalidade:'Convencional',posto:'Não se aplica',te:0.39062,tusd:0.35274}
];
const params={cnpj,data:'2025-01-01',classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',
  ponta_kwh:'30',intermediario_kwh:'30',fora_ponta_kwh:'240'};
const snapshot=rr=>{const c=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});rr.forEach(r=>c.add(r));return c.finish({date:today,generation:today});};
const simulate=(s,p={})=>simulateWhiteTariff(s,parseWhiteTariffQuery({...params,...p},today),SOURCE,today);

test('same date, CNPJ, category and kWh; compare equal total consumption and ignore unrelated rates',()=>{
 const s=snapshot([...rows,rows[0],{...rows[0],cnpj:'02341470000144'},{...rows[0],unidade:'R$/kW'},
  {...rows[0],subclasse:'Baixa Renda'},{...rows[0],modalidade:'Convencional'},
  {...rows[0],inicio_vigencia:'2023-10-22',fim_vigencia:'2024-10-21'},{...rows[3],modalidade:'Convencional pré-pagamento'}]);
 const r=simulate(s,{cnpj:'07.522.669/0001-92'});
 assert.equal(r.simulacao_completa,true);assert.equal(r.consumo_total_kwh,300);
 assert.deepEqual(r.postos.map(p=>p.te_tusd),[1.2613,0.83363,0.6421]);
 assert.deepEqual(r.valores_estimados,{branca:216.95,convencional:223.01,diferenca_convencional_menos_branca:6.06,moeda:'BRL'});
 assert.equal(r.tarifa_convencional.tarifa.resolucao,'REH A');assert.equal(r.fonte.vigencia_em,'2025-01-01');
 assert.equal(simulate(s,{data:base.inicio_vigencia}).simulacao_completa,true);
 assert.equal(simulate(s,{data:base.fim_vigencia}).simulacao_completa,true);
});
test('zero per band, all peak versus all off-peak and exact cent/tie rounding',()=>{
 const s=snapshot(rows);
 assert.equal(simulate(s,{ponta_kwh:'300',intermediario_kwh:'0',fora_ponta_kwh:'0'}).valores_estimados.diferenca_convencional_menos_branca,-155.38);
 assert.equal(simulate(s,{ponta_kwh:'0',intermediario_kwh:'0',fora_ponta_kwh:'300'}).valores_estimados.diferenca_convencional_menos_branca,30.38);
 const ties=snapshot(rows.map((r,i)=>({...r,te:i===3?0.015:0.005,tusd:0})));
 let r=simulate(ties,{ponta_kwh:'1.000',intermediario_kwh:'0',fora_ponta_kwh:'0'});
 assert.deepEqual(r.valores_estimados,{branca:0.01,convencional:0.02,diferenca_convencional_menos_branca:0.01,moeda:'BRL'});
 r=simulate(ties,{ponta_kwh:'0.333',intermediario_kwh:'0.333',fora_ponta_kwh:'0.334'});
 assert.equal(r.consumo_total_kwh,1);assert.equal(r.valores_estimados.branca,0.01);
 const negative=snapshot(rows.map(r=>({...r,te:-0.005,tusd:0})));
 assert.equal(simulate(negative,{ponta_kwh:'1',intermediario_kwh:'0',fora_ponta_kwh:'0'}).valores_estimados.branca,-0.01);
});
test('missing or ambiguous rows (even zero-consumption bands) suppress all estimates',()=>{
 for(const rr of [rows.slice(0,3),[rows[0],rows[2],rows[3]],[...rows,{...rows[0],te:0.7,resolucao:'REH B'}]]){
  const r=simulate(snapshot(rr),{intermediario_kwh:'0'});
  assert.equal(r.simulacao_completa,false);
  assert.deepEqual(r.valores_estimados,{branca:null,convencional:null,diferenca_convencional_menos_branca:null,moeda:'BRL'});
 }
 assert.equal(simulate(snapshot([...rows,{...rows[0],resolucao:'REH B'}])).postos[0].situacao,'multiplos_registros');
 assert.equal(simulate(snapshot(rows),{cnpj:'00000000000000'}).tarifa_convencional.situacao,'cnpj_sem_registros');
 assert.equal(simulate(snapshot(rows),{data:'2024-10-21'}).postos[0].situacao,'sem_vigencia_na_data');
});
test('strict input bounds, mandatory zero values, allowed subgroups, exact categories',()=>{
 const {fora_ponta_kwh,...missing}=params;
 for(const p of [missing,{...params,ponta_kwh:'-1'},{...params,ponta_kwh:'1e3'},{...params,ponta_kwh:'0.0001'},
  {...params,ponta_kwh:'1000000.001'},{...params,ponta_kwh:'2,5'},{...params,ponta_kwh:['1','2']},
  {...params,ponta_kwh:'0',intermediario_kwh:'0',fora_ponta_kwh:'0'},{...params,data:'2027-01-01'},
  {...params,data:'2025-02-30'},{...params,subgrupo:'B4'},{...params,subgrupo:'A4'},{...params,unidade:'R$/kW'},
  {...params,modalidade:'Branca'},{...params,classe:['Residencial','Rural']},{...params,cnpj:'123'}])
  assert.throws(()=>parseWhiteTariffQuery(p,today));
 assert.equal(simulate(snapshot(rows),{ponta_kwh:'1000000',intermediario_kwh:'1000000',fora_ponta_kwh:'1000000'}).consumo_total_kwh,3000000);
 const rural=rows.map(r=>({...r,classe:'Rural',subclasse:'Rural',subgrupo:'B2'}));
 assert.equal(simulate(snapshot(rural),{classe:'Rural',subclasse:'Rural',subgrupo:'B2'}).simulacao_completa,true);
});
test('stale/future/missing snapshot denied; actual committed ANEEL sample reproduces estimates',()=>{
 assert.equal(simulate(undefined),null);
 const s=snapshot(rows);
 assert.equal(simulateWhiteTariff(s,parseWhiteTariffQuery(params,today),SOURCE,'2027-01-05'),null);
 assert.equal(simulateWhiteTariff(s,parseWhiteTariffQuery(params,today),SOURCE,'2026-12-27'),null);
 const e=readFileSync(new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),'utf8');
 const meta=JSON.parse(gunzipSync(Buffer.from(e.trim(),'base64')).toString('utf8'));
 const actual=simulateWhiteTariff(decodeHistoricalSnapshot(e,meta.date),parseWhiteTariffQuery(params,meta.date),SOURCE,meta.date);
 assert.equal(actual.simulacao_completa,true);assert.deepEqual(actual.valores_estimados,{branca:216.95,convencional:223.01,diferenca_convencional_menos_branca:6.06,moeda:'BRL'});
 assert.deepEqual(actual.postos.map(p=>p.te_tusd),[1.2613,0.83363,0.6421]);
});
test('HTTP simulation route, provenance, existing history, errors and unavailable cache',async()=>{
 const date=saoPauloDate();let s={...snapshot(rows),date,generation:date,source:'aneel-snapshot'};
 const app=express();app.use('/tarifas',createTarifasRouter(()=>undefined,()=>s));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const baseUrl='http://127.0.0.1:'+server.address().port+'/tarifas';
 const url=baseUrl+'/simulacao/branca?'+new URLSearchParams(params);
 try{
  const r=await fetch(url);assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');
  assert.equal(r.headers.get('x-tariff-data-date'),date);assert.equal((await r.json()).valores_estimados.branca,216.95);
  assert.equal((await fetch(url+'&ponta_kwh=1')).status,400);
  assert.equal((await fetch(baseUrl+'/historico?cnpj='+cnpj+'&data=2025-01-01')).status,200);
  s={...snapshot(rows.slice(0,3)),date,generation:date};
  const incomplete=await fetch(url);assert.equal(incomplete.status,200);assert.equal((await incomplete.json()).simulacao_completa,false);
  s=undefined;const unavailable=await fetch(url);assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('retry-after'),'60');
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
