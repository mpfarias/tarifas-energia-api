import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHistoricalCollector,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';
import {parseDetailedResidentialQuery,estimateDetailedResidential,FLAG_SOURCE} from '../services/detailedResidentialModel.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {SOURCE} from '../services/advancedTariffService.js';
import {saoPauloDate} from '../services/tariffModel.js';
import flags,{announcedFlags} from '../data/bandeiras.js';
const today='2026-12-28',cnpj='07522669000192';
const row={distribuidora:'A',cnpj,classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh',inicio_vigencia:'2024-10-22',fim_vigencia:'2025-10-21',resolucao:'REH A',te:0.39062,tusd:0.35274};
const params={cnpj,data:'2025-08-01',consumo_kwh:'300',bandeira_aplicavel:'true'};
const red={mes:'2025-08',tipo:'vermelha',patamar:2,valor_adicional_kwh:0.07877};
const snapshot=rows=>{const c=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});rows.forEach(r=>c.add(r));return c.finish({date:today,generation:today});};
const run=(s,p={},history=flags,announcements=announcedFlags,date=today)=>estimateDetailedResidential(s,parseDetailedResidentialQuery({...params,...p},date),SOURCE,history,announcements,date);
test('detailed residential exact conventional B1, red 2 and independently calculated component amounts',()=>{
 const s=snapshot([row,row,{...row,modalidade:'Branca'},{...row,subclasse:'Baixa Renda'},{...row,unidade:'R$/kW'},{...row,cnpj:'02341470000144'}]);
 const r=run(s,{cnpj:'07.522.669/0001-92'});
 assert.equal(r.estimativa_completa,true);
 assert.deepEqual(r.dados,{cnpj,data:'2025-08-01',competencia_bandeira:'2025-08',consumo_kwh:300,bandeira_aplicavel:true,situacao_tarifa:'encontrado',registros_tarifa:1,situacao_bandeira:'encontrado',tarifa:row,bandeira:red,tarifa_total_kwh:0.82213,valor_te:117.19,valor_tusd:105.82,valor_bandeira:23.63,valor_estimado:246.64,ajuste_arredondamento:0,moeda:'BRL'});
 assert.equal(r.fonte.vigencia_em,params.data);assert.equal(r.fonte.url,SOURCE);assert.deepEqual(r.fonte_bandeira,{competencia:'2025-08',url:FLAG_SOURCE,origem:'acionamento_aneel'});
 for(const data of [row.inicio_vigencia,row.fim_vigencia])assert.equal(run(s,{data}).estimativa_completa,true);
 for(const data of ['2024-10-21','2025-10-22'])assert.equal(run(s,{data}).dados.valor_estimado,null);
});
test('detailed flag exact monthly effective boundary, green zero, yellow, red1, red2 and historic scarcity',()=>{
 const s=snapshot([{...row,inicio_vigencia:'2015-01-01',fim_vigencia:'2026-12-31'}]);
 for(const [data,amount,type] of [['2025-04-30',0,'verde'],['2025-05-01',1.89,'amarela'],['2025-06-01',4.46,'vermelha'],['2025-07-31',4.46,'vermelha'],['2025-08-01',7.88,'vermelha'],['2021-09-01',14.2,'escassez_hidrica']]){
  const r=run(s,{data,consumo_kwh:'100'}).dados;assert.equal(r.bandeira.tipo,type);assert.equal(r.valor_bandeira,amount);assert.equal(r.competencia_bandeira,data.slice(0,7));
 }
});
test('detailed rounding half-away from zero, independently rounded total, zero, fractions, limits',()=>{
 const s=snapshot([row]);
 const zero=run(s,{consumo_kwh:'0'}).dados;for(const key of ['valor_te','valor_tusd','valor_bandeira','valor_estimado','ajuste_arredondamento'])assert.equal(zero[key],0);
 const max=run(s,{consumo_kwh:'1000000'}).dados;assert.equal(max.valor_estimado,822130);
 for(const kwh of ['0.001','0.007','1.234','285.237','999.99']){
  const r=run(s,{consumo_kwh:kwh}).dados;
  assert.equal(r.valor_estimado,Math.round(Number(kwh)*0.82213*100)/100);
  assert.equal(Math.round((r.valor_te+r.valor_tusd+r.valor_bandeira+r.ajuste_arredondamento)*100),Math.round(r.valor_estimado*100));
 }
 const two=run(snapshot([{...row,te:0.005,tusd:0.005}]),{consumo_kwh:'1'},[{mes:'2025-08',tipo:'verde',valor_adicional_kwh:0}]).dados;
 assert.equal(two.valor_te,0.01);assert.equal(two.valor_tusd,0.01);assert.equal(two.valor_estimado,0.01);assert.equal(two.ajuste_arredondamento,-0.01);
 const negative=run(snapshot([{...row,te:-0.005,tusd:0}]),{consumo_kwh:'1'},[{mes:'2025-08',tipo:'verde',valor_adicional_kwh:0}]).dados;
 assert.equal(negative.valor_te,-0.01);assert.equal(negative.valor_estimado,-0.01);
});
test('detailed missing tariff and flag retain known components but never fabricate totals',()=>{
 const s=snapshot([row]);
 for(const rr of [[{...row,modalidade:'Branca'}],[{...row,cnpj:'02341470000144'}],[row,{...row,resolucao:'REH B'}],[{...row,te:1000001}]]){
  const r=run(snapshot(rr),{consumo_kwh:'0'});
  assert.equal(r.estimativa_completa,false);assert.equal(r.dados.tarifa,null);assert.equal(r.dados.valor_te,null);assert.equal(r.dados.valor_tusd,null);assert.equal(r.dados.valor_bandeira,0);assert.equal(r.dados.valor_estimado,null);
 }
 assert.equal(run(snapshot([row,{...row,resolucao:'REH B'}])).dados.situacao_tarifa,'multiplos_registros');
 for(const [h,status] of [[[],'sem_registro'],[[red,red],'multiplos_registros'],[[{...red,valor_adicional_kwh:-1}],'registro_invalido'],[[{...red,patamar:3}],'registro_invalido'],[[{mes:red.mes,tipo:'verde',valor_adicional_kwh:0.01}],'registro_invalido']]){
  const r=run(s,{},h,[]);assert.equal(r.estimativa_completa,false);assert.equal(r.dados.valor_te,117.19);assert.equal(r.dados.valor_bandeira,null);assert.equal(r.dados.valor_estimado,null);assert.equal(r.dados.situacao_bandeira,status);assert.equal(r.fonte_bandeira.url,null);
 }
});
test('detailed exact officially announced month fallback, official history precedence, never future',()=>{
 const s={...snapshot([{...row,inicio_vigencia:'2026-10-22',fim_vigencia:'2027-10-21'}]),date:'2027-01-01',generation:'2027-01-01'};
 const date='2027-01-01',p={data:date,consumo_kwh:'100'};
 const r=run(s,p,[],announcedFlags,date);assert.equal(r.dados.valor_bandeira,0);assert.equal(r.fonte_bandeira.origem,'anuncio_aneel');assert.match(r.fonte_bandeira.url,/ano-novo/);
 const revised={mes:'2027-01',tipo:'amarela',valor_adicional_kwh:0.01885};
 const u=run(s,p,[revised],announcedFlags,date);assert.equal(u.dados.valor_bandeira,1.89);assert.equal(u.fonte_bandeira.origem,'acionamento_aneel');
 assert.throws(()=>run(s,p,[],announcedFlags,'2026-12-31'));
 assert.equal(run({...s,date:'2027-02-01'},{data:'2027-02-01'},[],announcedFlags,'2027-02-01').dados.situacao_bandeira,'sem_registro');
});
test('detailed validates missing, duplicate, malformed, excessive and unconfirmed applicability',()=>{
 for(const k of Object.keys(params)){const p={...params};delete p[k];assert.throws(()=>parseDetailedResidentialQuery(p,today));}
 for(const [k,values] of Object.entries({consumo_kwh:['-1','1000000.001','1e3','Infinity','NaN','0.0001','1,5','',['1','2'],1,'1'.repeat(10000)],bandeira_aplicavel:['false','TRUE','1',true,['true','true'],null],cnpj:['123','a','07522669000192\u0000'],data:['2027-01-01','2025-02-30','2025-1-01']}))
 for(const value of values)assert.throws(()=>parseDetailedResidentialQuery({...params,[k]:value},today),k);
 for(const extra of [{tarifa:0},{unidade:'R$/kW'},{classe:'Industrial'},{bandeira:'verde'}])assert.throws(()=>parseDetailedResidentialQuery({...params,...extra},today));
});
test('detailed cache outage, expired/future and committed official snapshot example',()=>{
 const p=parseDetailedResidentialQuery(params,today),s=snapshot([row]);
 for(const [ss,date] of [[undefined,today],[s,'2027-01-05'],[s,'2026-12-27']])assert.equal(estimateDetailedResidential(ss,p,SOURCE,flags,announcedFlags,date),null);
 const encoded=readFileSync(new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),'utf8');
 const {date}=JSON.parse(gunzipSync(Buffer.from(encoded.trim(),'base64')).toString());
 const actual=run(decodeHistoricalSnapshot(encoded,date),{},flags,announcedFlags,date);
 assert.equal(actual.dados.valor_estimado,246.64);assert.equal(actual.dados.tarifa.te,0.39062);assert.equal(actual.dados.tarifa.tusd,0.35274);assert.equal(actual.dados.bandeira.valor_adicional_kwh,0.07877);
});
test('detailed HTTP 16 concurrent requests, old routes unchanged, missing flag and tariff cache recovery',async()=>{
 const date=saoPauloDate();let s={...snapshot([row]),date,generation:date,source:'aneel-snapshot'},history=flags;
 const app=express();app.use('/tarifas',createTarifasRouter(()=>undefined,()=>s,()=>({history,announcements:[]})));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const root='http://127.0.0.1:'+server.address().port+'/tarifas';
 const url=root+'/consumo/residencial?'+new URLSearchParams(params),historical=root+'/historico?cnpj='+cnpj+'&data=2025-08-01';
 try{
 const before=await (await fetch(historical)).json();
 const results=await Promise.all(Array.from({length:16},()=>fetch(url)));
 for(const r of results){assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');assert.equal(r.headers.get('x-tariff-data-date'),date);assert.equal((await r.json()).dados.valor_estimado,246.64);}
 assert.deepEqual(await (await fetch(historical)).json(),before);
 for(const suffix of ['&consumo_kwh=1','&unidade=R%24%2FkW','&bandeira_aplicavel=false'])assert.equal((await fetch(url+suffix)).status,400);
 history=[];const partial=await fetch(url);assert.equal(partial.status,200);assert.equal((await partial.json()).dados.valor_estimado,null);
 s=undefined;const unavailable=await fetch(url);assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('retry-after'),'60');
 s={...snapshot([row]),date,generation:date};history=flags;assert.equal((await (await fetch(url)).json()).dados.valor_estimado,246.64);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
