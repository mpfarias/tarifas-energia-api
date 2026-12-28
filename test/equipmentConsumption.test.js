import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHistoricalCollector,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';
import {parseEquipmentQuery,estimateEquipmentConsumption} from '../services/equipmentConsumptionModel.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {SOURCE} from '../services/advancedTariffService.js';
import {saoPauloDate} from '../services/tariffModel.js';

const today='2026-12-28',cnpj='07522669000192';
const row={distribuidora:'A',cnpj,classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh',inicio_vigencia:'2024-10-22',fim_vigencia:'2025-10-21',resolucao:'REH A',te:0.39062,tusd:0.35274};
const params={cnpj,data:'2025-01-01',potencia_w:'1200',horas_por_dia:'8',dias:'30'};
const snapshot=rows=>{const c=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});rows.forEach(r=>c.add(r));return c.finish({date:today,generation:today});};
const run=(s,p={})=>estimateEquipmentConsumption(s,parseEquipmentQuery({...params,...p},today),SOURCE,today);

test('equipment consumption: exact conventional B1 rate, independent arithmetic and source provenance',()=>{
 const s=snapshot([row,row,{...row,modalidade:'Branca'},{...row,subclasse:'Baixa Renda'},{...row,unidade:'R$/kW'},{...row,cnpj:'02341470000144'}]);
 const r=run(s,{cnpj:'07.522.669/0001-92'});
 assert.equal(r.estimativa_completa,true);
 assert.deepEqual(r.dados,{cnpj,potencia_w:1200,horas_por_dia:8,dias:30,consumo_kwh:288,situacao:'encontrado',registros_correspondentes:1,tarifa:row,te_tusd:0.74336,valor_estimado:214.09,moeda:'BRL'});
 assert.equal(r.fonte.vigencia_em,params.data);assert.equal(r.fonte.url,SOURCE);
 for(const data of [row.inicio_vigencia,row.fim_vigencia])assert.equal(run(s,{data}).estimativa_completa,true);
 for(const data of ['2024-10-21','2025-10-22'])assert.equal(run(s,{data}).dados.valor_estimado,null);
});

test('equipment zero, fractional watts/hours, max usage and unbiased integer cent calculations',()=>{
 const s=snapshot([row]);
 for(const p of [{potencia_w:'0'},{horas_por_dia:'0'}])assert.equal(run(s,p).dados.valor_estimado,0);
 const small=run(s,{potencia_w:'0.001',horas_por_dia:'0.001',dias:'1'});
 assert.equal(small.dados.consumo_kwh,0.000000001);assert.equal(small.dados.valor_estimado,0);
 assert.equal(run(s,{potencia_w:'100000',horas_por_dia:'24',dias:'31'}).dados.consumo_kwh,74400);
 assert.equal(run(s,{potencia_w:'100000',horas_por_dia:'24',dias:'31'}).dados.valor_estimado,55305.98);
 const ties=snapshot([{...row,te:0.005,tusd:0}]);
 assert.equal(run(ties,{potencia_w:'1000',horas_por_dia:'1',dias:'1'}).dados.valor_estimado,0.01);
 assert.equal(run(snapshot([{...row,te:-0.005,tusd:0}]),{potencia_w:'1000',horas_por_dia:'1',dias:'1'}).dados.valor_estimado,-0.01);
 const cases=[[100,1.5,7],[285.25,3.125,11],[999.99,23.999,31],[0,12,15]];
 for(const [power,hours,days] of cases){
   const result=run(s,{potencia_w:String(power),horas_por_dia:String(hours),dias:String(days)}).dados;
   const expected=power*hours*days/1000;
   assert.ok(Math.abs(result.consumo_kwh-expected)<1e-8);
   assert.equal(result.valor_estimado,Math.round(expected*0.74336*100)/100);
 }
});

test('equipment missing/ambiguous tariff never treated as zero, even with zero usage',()=>{
 for(const rr of [[{...row,modalidade:'Branca'}],[{...row,cnpj:'02341470000144'}],[row,{...row,resolucao:'REH B'}]]){
  const r=run(snapshot(rr),{potencia_w:'0'});
  assert.equal(r.estimativa_completa,false);assert.equal(r.dados.consumo_kwh,0);assert.equal(r.dados.tarifa,null);assert.equal(r.dados.te_tusd,null);assert.equal(r.dados.valor_estimado,null);
 }
 assert.equal(run(snapshot([row,{...row,resolucao:'REH B'}])).dados.situacao,'multiplos_registros');
 assert.equal(run(snapshot([row]),{data:'2024-10-21'}).dados.situacao,'sem_vigencia_na_data');
 assert.equal(run(snapshot([row]),{cnpj:'00000000000000'}).dados.situacao,'cnpj_sem_registros');
});

test('equipment strict limits, no unknown fields, duplicates, coerced values, invalid dates or extra precision',()=>{
 for(const k of Object.keys(params)){const copy={...params};delete copy[k];assert.throws(()=>parseEquipmentQuery(copy,today));}
 for(const [k,values] of Object.entries({
  potencia_w:['-1','100000.001','1e3','Infinity','NaN','0.0001','1,5','', ['1','2'],1,'1'.repeat(10000)],
  horas_por_dia:['24.001','-1','0.0001','1e1','1,2',' 1',null,{}],
  dias:['0','32','1.5','-1','1e1',1,['1','2'],'100000'],
  cnpj:['123','a','07522669000192\u0000'],
  data:['2027-01-01','2025-02-30','2025-1-01','2025-01-01T00:00:00'],
 })){for(const value of values)assert.throws(()=>parseEquipmentQuery({...params,[k]:value},today),k+': '+String(value).slice(0,80));}
 for(const extra of [{tarifa:0},{unidade:'R$/kW'},{classe:'Industrial'},{__proto__:null,unknown:'x'}])assert.throws(()=>parseEquipmentQuery({...params,...extra},today));
});

test('equipment expired or future snapshot unavailable; committed ANEEL snapshot independently reproduces example',()=>{
 const p=parseEquipmentQuery(params,today),s=snapshot([row]);
 assert.equal(estimateEquipmentConsumption(undefined,p,SOURCE,today),null);
 assert.equal(estimateEquipmentConsumption(s,p,SOURCE,'2027-01-05'),null);
 assert.equal(estimateEquipmentConsumption(s,p,SOURCE,'2026-12-27'),null);
 const encoded=readFileSync(new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),'utf8');
 const {date}=JSON.parse(gunzipSync(Buffer.from(encoded.trim(),'base64')).toString());
 const actual=estimateEquipmentConsumption(decodeHistoricalSnapshot(encoded,date),parseEquipmentQuery(params,date),SOURCE,date);
 assert.equal(actual.dados.consumo_kwh,288);assert.equal(actual.dados.valor_estimado,214.09);assert.equal(actual.dados.tarifa.te,0.39062);assert.equal(actual.dados.tarifa.tusd,0.35274);
});

test('equipment GET contract: concurrent requests, existing history unchanged, invalid and unavailable cache',async()=>{
 const date=saoPauloDate();let s={...snapshot([row]),date,generation:date,source:'aneel-snapshot'};
 const app=express();app.use('/tarifas',createTarifasRouter(()=>undefined,()=>s));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const root='http://127.0.0.1:'+server.address().port+'/tarifas';
 const url=root+'/consumo/equipamento?'+new URLSearchParams(params);
 const history=root+'/historico?cnpj='+cnpj+'&data=2025-01-01';
 try{
  const before=await (await fetch(history)).json();
  const results=await Promise.all(Array.from({length:16},()=>fetch(url)));
  for(const r of results){assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');assert.equal(r.headers.get('x-tariff-data-date'),date);assert.equal((await r.json()).dados.valor_estimado,214.09);}
  assert.deepEqual(await (await fetch(history)).json(),before);
  for(const suffix of ['&dias=1','&unidade=R%24%2FkW','&extra=1'])assert.equal((await fetch(url+suffix)).status,400);
  s={...snapshot([row,{...row,resolucao:'REH B'}]),date,generation:date};
  const incomplete=await fetch(url);assert.equal(incomplete.status,200);assert.equal((await incomplete.json()).dados.valor_estimado,null);
  s=undefined;const unavailable=await fetch(url);assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('retry-after'),'60');
  s={...snapshot([row]),date,generation:date};assert.equal((await fetch(url)).status,200);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
