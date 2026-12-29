import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createHistoricalCollector,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';
import {parseEnergySavings,simulateEnergySavings} from '../services/energySavingsModel.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {saoPauloDate} from '../services/tariffModel.js';
import {SOURCE} from '../services/advancedTariffService.js';
import flags,{announcedFlags} from '../data/bandeiras.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const today='2026-12-28',cnpj='07522669000192';
const row={distribuidora:'A',cnpj,classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh',inicio_vigencia:'2024-10-22',fim_vigencia:'2025-10-21',resolucao:'REH A',te:0.39062,tusd:0.35274};
const body={cnpj,data:'2025-08-01',dias:30,bandeira_aplicavel:true,atual:{potencia_w:'1500',horas_por_dia:'6'},proposto:{potencia_w:'900',horas_por_dia:'6'}};
const snapshot=rows=>{const c=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});rows.forEach(r=>c.add(r));return c.finish({date:today,generation:today});};
const run=(s,p={},history=flags,announcements=announcedFlags,t=today)=>simulateEnergySavings(s,parseEnergySavings({...body,...p},t),SOURCE,history,announcements,t);
test('same official B1 reference, independent annual and monthly rounding, red flag and simple payback',()=>{
 const r=run(snapshot([row,{...row,modalidade:'Branca'},{...row,subclasse:'Baixa Renda'}]),{investimento_reais:'600'});
 assert.equal(r.estimativa_completa,true);
 const d=r.dados;assert.equal(d.tarifa_total_kwh,0.82213);assert.equal(d.atual.consumo_kwh,270);assert.equal(d.proposto.consumo_kwh,162);
 assert.equal(d.economia_kwh,108);assert.equal(d.economia_percentual,40);assert.equal(d.atual.valor_estimado,221.98);assert.equal(d.proposto.valor_estimado,133.19);
 assert.equal(d.economia_mensal,88.79);assert.equal(d.economia_anual,1065.48);assert.deepEqual(d.retorno,{investimento_reais:600,meses:6.76,situacao:'calculado'});
 assert.equal(r.fonte.vigencia_em,body.data);assert.equal(r.fonte_bandeira.competencia,'2025-08');
 const b=run(snapshot([row]),{bandeira_aplicavel:false},[]);assert.equal(b.dados.tarifa_total_kwh,0.74336);assert.equal(b.dados.economia_mensal,80.28);assert.equal(b.dados.economia_anual,963.39);assert.equal(b.fonte_bandeira,null);assert.equal(b.dados.retorno,null);
});
test('zero baseline, negative savings, no savings, zero investment and numerical bounds',()=>{
 const s=snapshot([row]),zero={potencia_w:'0',horas_por_dia:'6'};
 const neg=run(s,{atual:zero,investimento_reais:'10'}).dados;
 assert.equal(neg.economia_percentual,null);assert.equal(neg.economia_kwh,-162);assert.equal(neg.economia_mensal,-133.19);assert.equal(neg.retorno.meses,null);
 assert.equal(run(s,{proposto:body.atual,investimento_reais:'0'}).dados.retorno.situacao,'sem_economia_positiva');
 assert.equal(run(s,{investimento_reais:'0'}).dados.retorno.meses,0);
 const tiny={potencia_w:'0.001',horas_por_dia:'0.001'};
 const max={potencia_w:'100000',horas_por_dia:'24'};
 assert.equal(run(s,{atual:tiny,proposto:max}).dados.economia_percentual,null);
 const slow=run(snapshot([{...row,te:0.00000001,tusd:0}]),{dias:1,atual:tiny,proposto:zero,bandeira_aplicavel:false,investimento_reais:'10000000'}).dados;
 assert.equal(slow.retorno.situacao,'fora_limite_numerico');assert.equal(slow.retorno.meses,null);
 assert.equal(run(s,{atual:max,proposto:zero,dias:31}).dados.atual.consumo_kwh,74400);
});
test('partial sources, ambiguity, missing flag, invalid tariff, stale cache and validity boundaries',()=>{
 for(const rows of [[{...row,modalidade:'Branca'}],[row,{...row,resolucao:'REH B'}],[{...row,te:-1}],[{...row,te:1000001}]]){
  const r=run(snapshot(rows),{investimento_reais:'600'});assert.equal(r.estimativa_completa,false);assert.equal(r.dados.economia_mensal,null);assert.equal(r.dados.economia_anual,null);assert.equal(r.dados.retorno.situacao,'dados_insuficientes');assert.equal(r.dados.economia_kwh,108);
 }
 const s=snapshot([row]);
 for(const h of [[],[flags.find(f=>f.mes==='2025-08'),flags.find(f=>f.mes==='2025-08')]])assert.equal(run(s,{},h,[]).dados.economia_mensal,null);
 for(const data of ['2024-10-22','2025-10-21'])assert.equal(run(s,{data,bandeira_aplicavel:false}).estimativa_completa,true);
 for(const data of ['2024-10-21','2025-10-22'])assert.equal(run(s,{data,bandeira_aplicavel:false}).estimativa_completa,false);
 assert.equal(run(undefined),null);assert.equal(run(s,{},flags,[],'2027-01-05'),null);
});
test('strict inputs and type, date, range, precision and unexpected-field rejection',()=>{
 for(const k of Object.keys(body)){const p={...body};delete p[k];assert.throws(()=>parseEnergySavings(p,today));}
 for(const p of [null,[],{}, {...body,extra:1},{...body,cnpj:'123'},{...body,data:'2025-02-30'},{...body,data:'2027-01-01'},{...body,bandeira_aplicavel:'true'},{...body,dias:0},{...body,dias:32},{...body,dias:'30'},{...body,dias:1.1},{...body,atual:{...body.atual,extra:1}}])assert.throws(()=>parseEnergySavings(p,today));
 for(const [key,values] of Object.entries({potencia_w:['-1','100000.001','1e3','0.0001',1,'1,5',null],horas_por_dia:['24.001','-1','1e2','0.0001',24]}))
 for(const value of values)assert.throws(()=>parseEnergySavings({...body,atual:{...body.atual,[key]:value}},today));
 for(const value of ['-1','10000000.01','1.001','1e3',1,null])assert.throws(()=>parseEnergySavings({...body,investimento_reais:value},today));
 assert.throws(()=>parseEnergySavings(body,today,true));
});
test('committed official snapshot and exact red flag',()=>{
 const encoded=readFileSync(new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),'utf8');
 const {date}=JSON.parse(gunzipSync(Buffer.from(encoded.trim(),'base64')).toString());
 const r=run(decodeHistoricalSnapshot(encoded,date),{investimento_reais:'600'},flags,announcedFlags,date);
 assert.equal(r.dados.economia_mensal,88.79);assert.equal(r.dados.retorno.meses,6.76);assert.match(r.dados.tarifa.resolucao,/3\.406/);
});
test('HTTP both routes, concurrent read-only, invalid requests, missing source, legacy endpoint',async()=>{
 const date=saoPauloDate();let s={...snapshot([row]),date,generation:date,source:'aneel-snapshot'};
 const app=express();app.use(express.json());app.use('/tarifas',createTarifasRouter(()=>undefined,()=>s));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const base='http://127.0.0.1:'+server.address().port+'/tarifas';
 const post=(p,b,headers={'Content-Type':'application/json'})=>fetch(base+p,{method:'POST',headers,body:JSON.stringify(b)});
 try{
  const p='/simulacao/economia',q='/simulacao/retorno';
  for(const r of await Promise.all(Array.from({length:16},()=>post(p,body)))){assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');assert.equal((await r.json()).dados.economia_mensal,88.79);}
  const ret=await post(q,{...body,investimento_reais:'600'});assert.equal(ret.status,200);assert.equal((await ret.json()).dados.retorno.meses,6.76);
  for(const [path,payload] of [[q,body],[p,{...body,investimento_reais:'600'}],[p+'?dias=2',body],[p,{...body,dias:0}]])assert.equal((await post(path,payload)).status,400);
  assert.equal((await post(p,body,{'Content-Type':'text/plain'})).status,415);
  assert.equal((await fetch(base+'/consumo/equipamento?cnpj='+cnpj+'&data=2025-08-01&dias=30&potencia_w=1500&horas_por_dia=6')).status,200);
  s=undefined;const outage=await post(p,body);assert.equal(outage.status,503);assert.equal(outage.headers.get('retry-after'),'60');
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
