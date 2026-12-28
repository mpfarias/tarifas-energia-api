import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHistoricalCollector,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';
import {parseMonthlyConsumptionQuery,projectMonthlyConsumption} from '../services/monthlyConsumptionModel.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {SOURCE} from '../services/advancedTariffService.js';
import {saoPauloDate} from '../services/tariffModel.js';
const today='2026-12-28',cnpj='07522669000192';
const row={distribuidora:'A',cnpj,classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh',inicio_vigencia:'2024-10-22',fim_vigencia:'2025-10-21',resolucao:'REH A',te:0.39062,tusd:0.35274};
const params={cnpj,data:'2025-01-01',inicio_ciclo:'2025-01-01',fim_ciclo:'2025-01-31',fim_observacao:'2025-01-10',consumo_kwh:'100'};
const snapshot=rows=>{const c=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});rows.forEach(r=>c.add(r));return c.finish({date:today,generation:today});};
const run=(s,p={})=>projectMonthlyConsumption(s,parseMonthlyConsumptionQuery({...params,...p},today),SOURCE,today);
test('projection exact rate, dates and independent arithmetic',()=>{
 const s=snapshot([row,row,{...row,modalidade:'Branca'},{...row,subclasse:'Baixa Renda'},{...row,unidade:'R$/kW'},{...row,cnpj:'02341470000144'}]);
 const r=run(s,{cnpj:'07.522.669/0001-92'});
 assert.equal(r.estimativa_completa,true);
 assert.deepEqual(r.dados,{cnpj,inicio_ciclo:'2025-01-01',fim_ciclo:'2025-01-31',fim_observacao:'2025-01-10',dias_ciclo:31,dias_observados:10,dias_restantes:21,consumo_observado_kwh:100,media_diaria_kwh:10,consumo_projetado_kwh:310,situacao:'encontrado',registros_correspondentes:1,tarifa:row,te_tusd:0.74336,valor_estimado:230.44,moeda:'BRL'});
 assert.equal(r.fonte.vigencia_em,params.data);assert.equal(r.fonte.url,SOURCE);
 for(const data of [row.inicio_vigencia,row.fim_vigencia])assert.equal(run(s,{data}).estimativa_completa,true);
 for(const data of ['2024-10-21','2025-10-22'])assert.equal(run(s,{data}).dados.valor_estimado,null);
});
test('projection day boundaries, leap year, cross-year, complete cycle, future end',()=>{
 const s=snapshot([row]);
 const cases=[
 ['2024-02-28','2024-03-01','2024-02-29',3,2],
 ['2024-12-31','2025-01-02','2025-01-01',3,2],
 ['2025-01-31','2025-01-31','2025-01-31',1,1],
 ['2025-01-01','2025-01-31','2025-01-31',31,31],
 ['2026-12-28','2027-02-27','2026-12-28',62,1]
 ];
 for(const [inicio_ciclo,fim_ciclo,fim_observacao,total,elapsed] of cases){
 const r=run(s,{inicio_ciclo,fim_ciclo,fim_observacao}).dados;
 assert.equal(r.dias_ciclo,total);assert.equal(r.dias_observados,elapsed);assert.equal(r.dias_restantes,total-elapsed);
 assert.equal(r.consumo_projetado_kwh,Math.round(100/elapsed*total*1000)/1000);
 }
});
test('projection zero, max, fractional exact cent rounding and no intermediate rounding',()=>{
 const s=snapshot([row]);
 assert.equal(run(s,{consumo_kwh:'0'}).dados.valor_estimado,0);
 assert.equal(run(s,{consumo_kwh:'1000000',inicio_ciclo:'2026-12-28',fim_ciclo:'2027-02-27',fim_observacao:'2026-12-28'}).dados.consumo_projetado_kwh,62000000);
 assert.equal(run(s,{consumo_kwh:'1000000',inicio_ciclo:'2026-12-28',fim_ciclo:'2027-02-27',fim_observacao:'2026-12-28'}).dados.valor_estimado,46088320);
 for(const [consumo_kwh,days] of [['0.001',3],['1.234',3],['285.237',7],['999.99',29]]){
 const r=run(s,{consumo_kwh,fim_observacao:'2025-01-'+String(days).padStart(2,'0')}).dados;
 const kwh=Number(consumo_kwh)/days*31;
 assert.equal(r.consumo_projetado_kwh,Math.round(kwh*1000)/1000);
 assert.equal(r.valor_estimado,Math.round(kwh*0.74336*100)/100);
 }
 const ties=snapshot([{...row,te:0.005,tusd:0}]);
 const oneDay={consumo_kwh:'1',fim_ciclo:'2025-01-01',fim_observacao:'2025-01-01'};
 assert.equal(run(ties,oneDay).dados.valor_estimado,0.01);
 assert.equal(run(snapshot([{...row,te:-0.005,tusd:0}]),oneDay).dados.valor_estimado,-0.01);
 // 1 kWh / 3 days * 4 days = 4/3; at 0.00375 this is exactly half a cent.
 assert.equal(run(snapshot([{...row,te:0.00375,tusd:0}]),{consumo_kwh:'1',fim_ciclo:'2025-01-04',fim_observacao:'2025-01-03'}).dados.valor_estimado,0.01);
});
test('projection missing or competing tariff remains null, including zero',()=>{
 for(const rr of [[{...row,modalidade:'Branca'}],[{...row,cnpj:'02341470000144'}],[row,{...row,resolucao:'REH B'}]]){
  const r=run(snapshot(rr),{consumo_kwh:'0'});
  assert.equal(r.estimativa_completa,false);assert.equal(r.dados.consumo_projetado_kwh,0);assert.equal(r.dados.tarifa,null);assert.equal(r.dados.te_tusd,null);assert.equal(r.dados.valor_estimado,null);
 }
 assert.equal(run(snapshot([row,{...row,resolucao:'REH B'}])).dados.situacao,'multiplos_registros');
 assert.equal(run(snapshot([row]),{data:'2024-10-21'}).dados.situacao,'sem_vigencia_na_data');
});
test('projection rejects missing or repeated, invalid, unknown, excessive or coercible inputs',()=>{
 for(const k of Object.keys(params)){const p={...params};delete p[k];assert.throws(()=>parseMonthlyConsumptionQuery(p,today));}
 for(const [k,values] of Object.entries({
 consumo_kwh:['-1','1000000.001','1e3','Infinity','NaN','0.0001','1,5','',['1','2'],1,'1'.repeat(10000)],
 inicio_ciclo:['2025-02-30','2025-01-11','2024-01-01','2025-1-01',['2025-01-01'],null],
 fim_ciclo:['2024-12-31','2025-01-09','2025-03-04','2025-01-32','2025-01-31T00:00:00'],
 fim_observacao:['2024-12-31','2025-02-01','2027-01-01','2025-02-30',{}],
 cnpj:['123','a','07522669000192\u0000'],data:['2027-01-01','2025-02-30','2025-1-01']
 }))for(const value of values)assert.throws(()=>parseMonthlyConsumptionQuery({...params,[k]:value},today),k+': '+String(value).slice(0,80));
 assert.throws(()=>parseMonthlyConsumptionQuery({...params,inicio_ciclo:'2026-12-28',fim_ciclo:'2027-01-03',fim_observacao:'2026-12-29'},today));
 for(const extra of [{tarifa:0},{unidade:'R$/kW'},{classe:'Industrial'},{inicio_observacao:'2025-01-02'}])assert.throws(()=>parseMonthlyConsumptionQuery({...params,...extra},today));
});
test('projection cache unavailable, expired or future; committed official snapshot verifies example',()=>{
 const p=parseMonthlyConsumptionQuery(params,today),s=snapshot([row]);
 assert.equal(projectMonthlyConsumption(undefined,p,SOURCE,today),null);
 assert.equal(projectMonthlyConsumption(s,p,SOURCE,'2027-01-05'),null);
 assert.equal(projectMonthlyConsumption(s,p,SOURCE,'2026-12-27'),null);
 const encoded=readFileSync(new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),'utf8');
 const {date}=JSON.parse(gunzipSync(Buffer.from(encoded.trim(),'base64')).toString());
 const actual=projectMonthlyConsumption(decodeHistoricalSnapshot(encoded,date),parseMonthlyConsumptionQuery(params,date),SOURCE,date);
 assert.equal(actual.dados.consumo_projetado_kwh,310);assert.equal(actual.dados.valor_estimado,230.44);assert.equal(actual.dados.tarifa.te,0.39062);assert.equal(actual.dados.tarifa.tusd,0.35274);
});
test('projection HTTP contract: 16 concurrent requests, adjacent routes unaffected, invalid and cache recovery',async()=>{
 const date=saoPauloDate();let s={...snapshot([row]),date,generation:date,source:'aneel-snapshot'};
 const app=express();app.use('/tarifas',createTarifasRouter(()=>undefined,()=>s));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const root='http://127.0.0.1:'+server.address().port+'/tarifas';
 const url=root+'/consumo/projecao?'+new URLSearchParams(params),history=root+'/historico?cnpj='+cnpj+'&data=2025-01-01',equipment=root+'/consumo/equipamento?cnpj='+cnpj+'&data=2025-01-01&potencia_w=1000&horas_por_dia=1&dias=1';
 try{
 const before=await Promise.all([history,equipment].map(async u=>(await fetch(u)).json()));
 const results=await Promise.all(Array.from({length:16},()=>fetch(url)));
 for(const r of results){assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');assert.equal(r.headers.get('x-tariff-data-date'),date);assert.equal((await r.json()).dados.valor_estimado,230.44);}
 assert.deepEqual(await Promise.all([history,equipment].map(async u=>(await fetch(u)).json())),before);
 for(const suffix of ['&consumo_kwh=1','&unidade=R%24%2FkW','&extra=1'])assert.equal((await fetch(url+suffix)).status,400);
 s={...snapshot([row,{...row,resolucao:'REH B'}]),date,generation:date};
 const incomplete=await fetch(url);assert.equal(incomplete.status,200);assert.equal((await incomplete.json()).dados.valor_estimado,null);
 s=undefined;const unavailable=await fetch(url);assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('retry-after'),'60');
 s={...snapshot([row]),date,generation:date};assert.equal((await fetch(url)).status,200);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
