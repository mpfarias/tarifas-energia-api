import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createHistoricalCollector,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';
import {parseEquipmentProfile,estimateEquipmentProfile} from '../services/equipmentProfileModel.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {saoPauloDate} from '../services/tariffModel.js';
import {SOURCE} from '../services/advancedTariffService.js';
import flags,{announcedFlags} from '../data/bandeiras.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const today='2026-12-28',cnpj='07522669000192';
const row={distribuidora:'A',cnpj,classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh',inicio_vigencia:'2024-10-22',fim_vigencia:'2025-10-21',resolucao:'REH A',te:0.39062,tusd:0.35274};
const a={id:'ar',nome:'Ar-condicionado',quantidade:2,potencia_w:'900',horas_por_dia:'4',dias:30};
const b={id:'chuveiro',nome:'Chuveiro',quantidade:1,potencia_w:'5500',horas_por_dia:'0.5',dias:30};
const body={cnpj,data:'2025-08-01',bandeira_aplicavel:true,equipamentos:[b,a]};
const snapshot=rows=>{const c=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});rows.forEach(r=>c.add(r));return c.finish({date:today,generation:today});};
const run=(s,p={},h=flags,f=announcedFlags,t=today)=>estimateEquipmentProfile(s,parseEquipmentProfile({...body,...p},t),SOURCE,h,f,t);
test('exact shared B1 reference, group quantity, descending ranking, individual and aggregate monthly and annual cost',()=>{
 const r=run(snapshot([row,{...row,modalidade:'Branca'},{...row,subclasse:'Baixa Renda'}]));
 assert.equal(r.estimativa_completa,true);
 const d=r.dados;assert.equal(d.tarifa_total_kwh,0.82213);assert.equal(d.quantidade_equipamentos,3);
 assert.equal(d.consumo_mensal_kwh,298.5);assert.equal(d.consumo_anual_kwh,3582);assert.equal(d.custo_mensal,245.41);assert.equal(d.custo_anual,2944.87);
 assert.equal(d.maior_consumidor_id,'ar');assert.deepEqual(d.equipamentos.map(i=>[i.id,i.posicao,i.consumo_mensal_kwh,i.participacao_percentual,i.custo_mensal]),[['ar',1,216,72.36,177.58],['chuveiro',2,82.5,27.64,67.83]]);
 assert.equal(r.fonte.vigencia_em,body.data);assert.equal(r.fonte_bandeira.competencia,'2025-08');
 const bare=run(snapshot([row]),{bandeira_aplicavel:false},[]);assert.equal(bare.dados.tarifa_total_kwh,0.74336);assert.equal(bare.dados.custo_mensal,221.89);assert.equal(bare.fonte_bandeira,null);
});
test('ties stable, zero usage, zero total, tiny fractional kWh, exact rounding reconciliation',()=>{
 const s=snapshot([{...row,te:0.005,tusd:0}]);
 const base={...a,quantidade:1,potencia_w:'1000',horas_por_dia:'1',dias:1};
 const p=run(s,{bandeira_aplicavel:false,equipamentos:[{...base,id:'b'},{...base,id:'a'},{...base,id:'z',potencia_w:'0'}]}).dados;
 assert.deepEqual(p.equipamentos.map(i=>i.id),['b','a','z']);assert.equal(p.custo_mensal,0.01);assert.equal(p.ajuste_arredondamento_mensal,-0.01);
 assert.equal(p.custo_anual,0.12);assert.equal(p.ajuste_arredondamento_anual,0);
 const zero=run(s,{equipamentos:[{...base,potencia_w:'0'}]}).dados;assert.equal(zero.maior_consumidor_id,null);assert.equal(zero.equipamentos[0].participacao_percentual,null);assert.equal(zero.custo_mensal,0);
 const tiny=run(s,{equipamentos:[{...base,potencia_w:'0.001',horas_por_dia:'0.001',quantidade:3}]}).dados;assert.equal(tiny.consumo_mensal_kwh,3e-9);assert.equal(tiny.consumo_anual_kwh,36e-9);assert.equal(tiny.equipamentos[0].participacao_percentual,100);
});
test('incomplete reference preserves physical consumption and ranking but not costs',()=>{
 for(const rows of [[{...row,modalidade:'Branca'}],[row,{...row,resolucao:'REH B'}],[{...row,te:-1}]]){
  const r=run(snapshot(rows));assert.equal(r.estimativa_completa,false);assert.equal(r.dados.custo_mensal,null);assert.equal(r.dados.custo_anual,null);assert.equal(r.dados.ajuste_arredondamento_anual,null);assert.equal(r.dados.consumo_mensal_kwh,298.5);assert.equal(r.dados.equipamentos[0].custo_mensal,null);
 }
 const s=snapshot([row]);assert.equal(run(s,{},[],[]).dados.custo_mensal,null);
 assert.equal(run(s,{data:'2025-10-21',bandeira_aplicavel:false}).estimativa_completa,true);
 assert.equal(run(s,{data:'2025-10-22',bandeira_aplicavel:false}).estimativa_completa,false);
 assert.equal(run(undefined),null);assert.equal(run(s,{},flags,[],'2027-01-05'),null);
});
test('strict validation: groups, ids, label, numbers, dates, quantity, limits, no custom tariff',()=>{
 for(const k of Object.keys(body)){const p={...body};delete p[k];assert.throws(()=>parseEquipmentProfile(p,today));}
 for(const p of [null,[],{}, {...body,tarifa:1},{...body,cnpj:'123'},{...body,data:'2025-02-30'},{...body,data:'2027-01-01'},{...body,bandeira_aplicavel:'true'}, {...body,equipamentos:[]},{...body,equipamentos:[a,a]},{...body,equipamentos:Array.from({length:51},(_,i)=>({...a,id:String(i)}))}])assert.throws(()=>parseEquipmentProfile(p,today));
 for(const [key,values] of Object.entries({id:['','a b','a'.repeat(65)],nome:['',' ',' abc','a\n','a\u200b','a'.repeat(81)],quantidade:[0,1001,1.5,'1'],dias:[0,32,'1',1.5],potencia_w:['-1','100000.001','1e3','0.0001',1],horas_por_dia:['24.001','-1','1e2',24]}))
 for(const value of values)assert.throws(()=>parseEquipmentProfile({...body,equipamentos:[{...a,[key]:value}]},today),key);
 assert.throws(()=>parseEquipmentProfile({...body,equipamentos:[{...a,unidade:'kW'}]},today));
 assert.throws(()=>parseEquipmentProfile({...body,equipamentos:[{...a,quantidade:1000,potencia_w:'100000',horas_por_dia:'24',dias:31}]},today));
 const max={...a,quantidade:1000,potencia_w:'1000',horas_por_dia:'10',dias:10};
 const items=Array.from({length:50},(_,i)=>({...a,id:String(i),quantidade:1}));
 assert.equal(parseEquipmentProfile({...body,equipamentos:items},today).items.length,50);
 const bounded={...max,potencia_w:'10000'};assert.equal(parseEquipmentProfile({...body,equipamentos:[bounded]},today).total,1000000000000000n);
 assert.throws(()=>parseEquipmentProfile({...body,equipamentos:[bounded,b]},today));
});
test('official historical snapshot real values',()=>{
 const encoded=readFileSync(new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),'utf8');
 const {date}=JSON.parse(gunzipSync(Buffer.from(encoded.trim(),'base64')).toString());
 const r=run(decodeHistoricalSnapshot(encoded,date),{},flags,announcedFlags,date);
 assert.equal(r.dados.custo_mensal,245.41);assert.match(r.dados.tarifa.resolucao,/3\.406/);
});
test('HTTP 16 concurrent profiles, response headers, wrong media, duplicate ID and cache unavailable',async()=>{
 const date=saoPauloDate();let s={...snapshot([row]),date,generation:date,source:'aneel-snapshot'};
 const app=express();app.use(express.json());app.use('/tarifas',createTarifasRouter(()=>undefined,()=>s));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const base='http://127.0.0.1:'+server.address().port+'/tarifas/consumo/equipamentos';
 const post=(b,suffix='',headers={'Content-Type':'application/json'})=>fetch(base+suffix,{method:'POST',headers,body:JSON.stringify(b)});
 try{
  for(const r of await Promise.all(Array.from({length:16},()=>post(body)))){assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');assert.equal((await r.json()).dados.custo_mensal,245.41);}
  assert.equal((await post({...body,equipamentos:[a,a]})).status,400);
  assert.equal((await post(body,'?cnpj=x')).status,400);
  assert.equal((await post(body,'',{'Content-Type':'text/plain'})).status,415);
  const missing=await post({...body,cnpj:'00000000000000'});assert.equal(missing.status,200);assert.equal((await missing.json()).dados.custo_mensal,null);
  s=undefined;const outage=await post(body);assert.equal(outage.status,503);assert.equal(outage.headers.get('retry-after'),'60');
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('100 deterministic varied profiles reconcile independently computed consumption, ranking, and cents',()=>{
 const s=snapshot([row]);let seed=1234567;
 const rand=max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};
 for(let trial=0;trial<100;trial++){
  const groups=Array.from({length:1+rand(20)},(_,i)=>({...a,id:String(i),quantidade:1+rand(5),potencia_w:String(rand(10000)),horas_por_dia:String(rand(25)),dias:1+rand(31)}));
  const expected=groups.map(g=>({id:g.id,wh:BigInt(g.quantidade)*BigInt(g.potencia_w)*BigInt(g.horas_por_dia)*BigInt(g.dias)}));
  const total=expected.reduce((n,e)=>n+e.wh,0n);
  const d=run(s,{equipamentos:groups}).dados;
  // rate = 82213/100000 BRL/kWh, independent whole-Wh arithmetic.
  const cents=wh=>(wh*82213n+500000n)/1000000n;
  assert.equal(d.consumo_mensal_kwh,Number(total)/1000);assert.equal(d.custo_mensal,Number(cents(total))/100);
  assert.equal(d.custo_anual,Number(cents(total*12n))/100);
  const sorted=[...expected].sort((a,b)=>a.wh>b.wh?-1:a.wh<b.wh?1:0);
  assert.deepEqual(d.equipamentos.map(x=>x.id),sorted.map(x=>x.id));
  for(let i=0;i<sorted.length;i++){assert.equal(d.equipamentos[i].custo_mensal,Number(cents(sorted[i].wh))/100);assert.equal(d.equipamentos[i].custo_anual,Number(cents(sorted[i].wh*12n))/100);}
  assert.equal(d.ajuste_arredondamento_mensal,Number(cents(total)-expected.reduce((c,e)=>c+cents(e.wh),0n))/100);
 }
});
