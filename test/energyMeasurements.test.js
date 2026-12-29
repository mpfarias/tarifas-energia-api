import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createHistoricalCollector,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';
import {parseEnergyMeasurements,analyzeEnergyMeasurements,measurementZones} from '../services/energyMeasurementsModel.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {saoPauloDate} from '../services/tariffModel.js';
import {SOURCE} from '../services/advancedTariffService.js';
import flags,{announcedFlags} from '../data/bandeiras.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const today='2026-12-28',cnpj='07522669000192',now=Date.parse('2026-12-28T12:00:00Z');
const row={distribuidora:'A',cnpj,classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh',inicio_vigencia:'2024-10-22',fim_vigencia:'2025-10-21',resolucao:'REH A',te:0.39062,tusd:0.35274};
const meter=(inicio,fim,consumo_wh,dispositivo='ar')=>({dispositivo,inicio,fim,consumo_wh});
const a=meter('2025-08-01T08:00:00-03:00','2025-08-01T10:00:00-03:00',1800);
const b=meter('2025-08-01T10:00:00-03:00','2025-08-01T12:00:00-03:00',2400);
const c=meter('2025-08-01T12:00:00-03:00','2025-08-01T14:00:00-03:00',2600);
const d=meter('2025-08-01T14:00:00-03:00','2025-08-01T16:00:00-03:00',2200);
const body={cnpj,bandeira_aplicavel:true,medicoes:[a,b,c,d]};
const snapshot=rows=>{const c=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});rows.forEach(r=>c.add(r));return c.finish({date:today,generation:today});};
const run=(s,p={},h=flags,f=announcedFlags,t=today)=>analyzeEnergyMeasurements(s,parseEnergyMeasurements({...body,...p},t,now),SOURCE,h,f,t);
test('official B1 tariff, Wh conversion, exact 9 kWh, sources, UTC output, totals and ranking',()=>{
 const r=run(snapshot([row,{...row,modalidade:'Branca'}]));assert.equal(r.estimativa_completa,true);
 const x=r.dados;assert.equal(x.consumo_wh,9000);assert.equal(x.consumo_kwh,9);assert.equal(x.custo_estimado,7.4);
 assert.equal(x.medicoes_precificadas,4);assert.equal(x.referencias.length,1);assert.equal(x.referencias[0].tarifa_total_kwh,0.82213);
 assert.equal(x.referencias[0].fonte_bandeira.competencia,'2025-08');assert.equal(x.medicoes[0].inicio,'2025-08-01T11:00:00.000Z');
 assert.deepEqual(x.medicoes.map(m=>m.custo_estimado),[1.48,1.97,2.14,1.81]);
 assert.equal(x.dispositivos[0].participacao_percentual,100);
 const other=run(snapshot([row]),{medicoes:[b,a,{...a,dispositivo:'outro'}]}).dados;
 assert.equal(other.consumo_wh,6000);assert.equal(other.dispositivos[0].dispositivo,'ar');assert.equal(other.dispositivos[0].participacao_percentual,70);
 assert.equal(run(snapshot([row]),{bandeira_aplicavel:false},[]).dados.custo_estimado,6.69);
});
test('different local dates select respective flag and tariff, exact midnight ends and distinct Brazil timezones',()=>{
 const first={...row,fim_vigencia:'2025-07-31'},second={...row,inicio_vigencia:'2025-08-01',te:.4,tusd:.35};
 const j=meter('2025-07-31T23:00:00-03:00','2025-08-01T00:00:00-03:00',1000);
 const k=meter('2025-08-01T00:00:00-03:00','2025-08-01T01:00:00-03:00',1000);
 const x=run(snapshot([first,second]),{medicoes:[k,j]}).dados;
 assert.deepEqual(x.referencias.map(r=>r.data),['2025-07-31','2025-08-01']);
 assert.equal(x.referencias[0].bandeira.patamar,1);assert.equal(x.referencias[1].bandeira.patamar,2);
 assert.deepEqual(x.medicoes.map(m=>m.data_referencia),['2025-08-01','2025-07-31']);
 assert.equal(x.custo_estimado,1.62);
 const z=meter('2025-08-01T03:00:00Z','2025-08-01T04:00:00Z',1000);
 assert.equal(run(snapshot([first,second]),{medicoes:[z],fuso_horario:'America/Manaus'}).dados.medicoes[0].data_referencia,'2025-07-31');
 assert.equal(run(snapshot([first,second]),{medicoes:[z]}).dados.medicoes[0].data_referencia,'2025-08-01');
 for(const zone of measurementZones)assert.doesNotThrow(()=>parseEnergyMeasurements({...body,fuso_horario:zone},today,now));
});
test('missing or ambiguous reference suppresses aggregate cost, preserves complete device and interval estimates',()=>{
 const unknown=meter('2025-11-01T10:00:00-03:00','2025-11-01T11:00:00-03:00',2000,'missing');
 const r=run(snapshot([row]),{medicoes:[a,unknown]});assert.equal(r.estimativa_completa,false);assert.equal(r.dados.custo_estimado,null);assert.equal(r.dados.consumo_wh,3800);assert.equal(r.dados.medicoes_precificadas,1);
 assert.equal(r.dados.medicoes[0].custo_estimado,1.48);assert.equal(r.dados.medicoes[1].custo_estimado,null);
 assert.equal(r.dados.dispositivos.find(x=>x.dispositivo==='ar').custo_estimado,1.48);
 for(const rows of [[{...row,modalidade:'Branca'}],[row,{...row,resolucao:'REH B'}],[{...row,te:-1}]])assert.equal(run(snapshot(rows)).dados.custo_estimado,null);
 assert.equal(run(snapshot([row]),{},[],[]).dados.custo_estimado,null);assert.equal(run(undefined),null);assert.equal(run(snapshot([row]),{},flags,[],'2027-01-05'),null);
});
test('zero consumption, fractional cents, deterministic tie and reconciliation',()=>{
 const s=snapshot([{...row,te:.005,tusd:0}]);
 const x=run(s,{bandeira_aplicavel:false,medicoes:[{...a,consumo_wh:1000,dispositivo:'b'},{...b,consumo_wh:1000,dispositivo:'a'}]}).dados;
 assert.equal(x.custo_estimado,.01);assert.equal(x.ajuste_arredondamento_medicoes,-.01);assert.equal(x.ajuste_arredondamento_dispositivos,-.01);assert.deepEqual(x.dispositivos.map(d=>d.dispositivo),['a','b']);
 const zero=run(s,{medicoes:[{...a,consumo_wh:0}]}).dados;assert.equal(zero.custo_estimado,0);assert.equal(zero.dispositivos[0].participacao_percentual,null);
});
test('strict timestamp validation, time zone, overlap and bounds',()=>{
 for(const p of [null,[],{}, {...body,extra:1},{...body,bandeira_aplicavel:'true'},{...body,fuso_horario:'UTC'},{...body,medicoes:[]},{...body,medicoes:[a,a]},{...body,medicoes:[a,{...a,inicio:'2025-08-01T11:00:00Z',fim:'2025-08-01T12:00:00Z'}]}, {...body,medicoes:Array(51).fill(a)}])assert.throws(()=>parseEnergyMeasurements(p,today,now));
 for(const value of ['2025-02-30T08:00:00Z','2025-08-01T24:00:00Z','2025-08-01T08:00:60Z','2025-08-01T08:00:00','2025-08-01T08:00:00-00:00','2025-08-01T08:00:00+14:01','2025-08-01T08:00:00+01:90','2025-08-01T08:00:00Z\n'])assert.throws(()=>parseEnergyMeasurements({...body,medicoes:[{...a,inicio:value}]},today,now),value);
 for(const value of [-1,1.1,'100',1000000001,null])assert.throws(()=>parseEnergyMeasurements({...body,medicoes:[{...a,consumo_wh:value}]},today,now));
 for(const value of ['','a b','a\n','a'.repeat(65)])assert.throws(()=>parseEnergyMeasurements({...body,medicoes:[{...a,dispositivo:value}]},today,now));
 for(const m of [meter('2025-08-01T23:00:00-03:00','2025-08-02T00:00:00.001-03:00',1),{...a,fim:a.inicio},{...a,fim:'2025-08-01T07:00:00-03:00'},meter('2026-12-28T09:00:00-03:00','2026-12-28T09:00:01-03:00',1)])assert.throws(()=>parseEnergyMeasurements({...body,medicoes:[m]},today,now));
 assert.throws(()=>parseEnergyMeasurements({...body,medicoes:[{...a,consumo_wh:1000000000},b]},today,now));
 const days=Array.from({length:32},(_,i)=>{const date=new Date(Date.UTC(2025,6,1+i)).toISOString().slice(0,10);return meter(date+'T12:00:00Z',date+'T13:00:00Z',1);});assert.throws(()=>parseEnergyMeasurements({...body,medicoes:days},today,now));
 const max=Array.from({length:50},(_,i)=>({...a,dispositivo:String(i),consumo_wh:20000000}));assert.equal(parseEnergyMeasurements({...body,medicoes:max},today,now).total,1000000000);
});
test('real historical snapshot validates the documented reference',()=>{
 const encoded=readFileSync(new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),'utf8');
 const {date}=JSON.parse(gunzipSync(Buffer.from(encoded.trim(),'base64')).toString());
 const r=run(decodeHistoricalSnapshot(encoded,date),{},flags,announcedFlags,date);assert.equal(r.dados.custo_estimado,7.4);assert.match(r.dados.referencias[0].tarifa.resolucao,/3\.406/);
});
test('HTTP 16 concurrent read-only analyses, cache headers, rejection and unavailable source',async()=>{
 const date=saoPauloDate();let s={...snapshot([row]),date,generation:date,source:'aneel-snapshot'};
 const app=express();app.use(express.json());app.use('/tarifas',createTarifasRouter(()=>undefined,()=>s));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const base='http://127.0.0.1:'+server.address().port+'/tarifas/consumo/medicoes';
 const post=(b,suffix='',headers={'Content-Type':'application/json'})=>fetch(base+suffix,{method:'POST',headers,body:JSON.stringify(b)});
 try{
  for(const r of await Promise.all(Array.from({length:16},()=>post(body)))){assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');assert.equal((await r.json()).dados.custo_estimado,7.4);}
  assert.equal((await post({...body,medicoes:[a,a]})).status,400);assert.equal((await post(body,'?cnpj=x')).status,400);assert.equal((await post(body,'',{'Content-Type':'text/plain'})).status,415);
  const missing=await post({...body,cnpj:'00000000000000'});assert.equal(missing.status,200);assert.equal((await missing.json()).dados.custo_estimado,null);
  s=undefined;const outage=await post(body);assert.equal(outage.status,503);assert.equal(outage.headers.get('retry-after'),'60');
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
