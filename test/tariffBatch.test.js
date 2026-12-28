import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHistoricalCollector,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';
import {parseTariffBatch,queryTariffBatch,MAX_BATCH} from '../services/tariffBatchModel.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {saoPauloDate} from '../services/tariffModel.js';
import {SOURCE} from '../services/advancedTariffService.js';

const today='2026-12-28',a='07522669000192',b='02341470000144';
const row={distribuidora:'A',cnpj:a,classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',
 modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh',te:0.39062,tusd:0.35274,
 inicio_vigencia:'2024-10-22',fim_vigencia:'2025-10-21',resolucao:'REH A'};
const other={...row,cnpj:b,distribuidora:'B',te:0.3202,tusd:0.34041};
const common={data:'2025-01-01',classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',
 modalidade:'Convencional',posto:'Nao se aplica',unidade:'R$/kWh'};
const one={id:'medidor-df',cnpj:a,...common},two={id:'medidor-rr',cnpj:b,...common};
const body={consultas:[one,two]};
const snapshot=rr=>{const c=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});rr.forEach(r=>c.add(r));return c.finish({date:today,generation:today});};
const run=(s,consultas=body.consultas)=>queryTariffBatch(s,parseTariffBatch({consultas},today),SOURCE,today);

test('mixed CNPJs, date, modality and units; order and correlation preserved',()=>{
 const s=snapshot([row,other,{...row,modalidade:'Branca',posto:'Ponta',te:0.6,tusd:0.65},
  {...row,unidade:'R$/kW',te:0,tusd:12.3},{...row,inicio_vigencia:'2023-10-22',fim_vigencia:'2024-10-21',te:0.41294}]);
 const r=run(s,[two,{...one,id:'peak',modalidade:'Branca',posto:'Ponta'},{...one,id:'demand',unidade:'R$/kW'},
  {...one,id:'old',data:'2024-10-21'},one]);
 assert.deepEqual(r.dados.map(x=>x.id),['medidor-rr','peak','demand','old','medidor-df']);
 assert.deepEqual(r.dados.map(x=>x.te_tusd),[0.66061,1.25,12.3,0.76568,0.74336]);
 assert.equal(r.dados[2].tarifa.unidade,'R$/kW');assert.equal(r.dados[3].data,'2024-10-21');
 assert.equal(r.lote_completo,true);assert.deepEqual(r.resumo,{solicitadas:5,com_tarifa_unica:5,sem_registro:0,ambiguas:0});
 assert.equal(r.fonte.data_coleta,today);assert.equal(Object.hasOwn(r.fonte,'vigencia_em'),false);
});
test('partial success and ambiguous or missing records never produce invented rates',()=>{
 const s=snapshot([row,other,{...other,te:0.4,resolucao:'REH C'}]);
 const r=run(s,[one,two,{...one,id:'unknown',cnpj:'00000000000000'},
  {...one,id:'outside',data:'2020-01-01'},{...one,id:'category',subclasse:'Unknown'}]);
 assert.deepEqual(r.dados.map(x=>x.situacao),['encontrado','multiplos_registros','cnpj_sem_registros','sem_vigencia_na_data','sem_correspondencia_aos_filtros']);
 assert.deepEqual(r.dados.map(x=>x.registros_correspondentes),[1,2,0,0,0]);
 assert.ok(r.dados.slice(1).every(x=>x.tarifa===null&&x.te_tusd===null));
 assert.equal(r.lote_completo,false);assert.deepEqual(r.resumo,{solicitadas:5,com_tarifa_unica:1,sem_registro:3,ambiguas:1});
});
test('normalized identical queries share one index lookup, even with different IDs',()=>{
 const s=snapshot([row]);const actual=s.groups;let reads=0;
 s.groups={get:c=>{reads++;return actual.get(c);}};
 const r=run(s,[one,{...one,id:'same',cnpj:'07.522.669/0001-92',posto:'Não se aplica',classe:'RESIDENCIAL'}]);
 assert.equal(reads,1);assert.equal(r.dados.length,2);assert.equal(r.dados[0].te_tusd,r.dados[1].te_tusd);
 assert.equal(r.dados[1].cnpj,a);
});
test('reject malformed batches, unknown/missing keys, duplicate IDs, invalid dates/units and oversized arrays',()=>{
 const {posto,...missing}=one;
 const oversized=Array.from({length:MAX_BATCH+1},(_,i)=>({...one,id:String(i)}));
 for(const p of [null,[],{}, {consultas:[]},{consultas:[one],extra:true},{consultas:oversized},{consultas:[one,one]},
  {consultas:[null]},{consultas:[missing]},{consultas:[{...one,pagina:1}]},{consultas:[{...one,id:'bad space'}]},
  {consultas:[{...one,id:'a'.repeat(65)}]},{consultas:[{...one,cnpj:123}]},{consultas:[{...one,data:'2027-01-01'}]},
  {consultas:[{...one,data:'2025-02-30'}]},{consultas:[{...one,unidade:'MWh'}]},{consultas:[{...one,posto:['Ponta']}]},
  JSON.parse('{"consultas":[{"id":"bad","__proto__":{}}]}')])
  assert.throws(()=>parseTariffBatch(p,today));
 assert.equal(parseTariffBatch({consultas:oversized.slice(0,MAX_BATCH)},today).length,MAX_BATCH);
});
test('stale/future/missing snapshot and real official example',()=>{
 assert.equal(run(undefined),null);
 const s=snapshot([row,other]),q=parseTariffBatch(body,today);
 assert.equal(queryTariffBatch(s,q,SOURCE,'2027-01-05'),null);assert.equal(queryTariffBatch(s,q,SOURCE,'2026-12-27'),null);
 const e=readFileSync(new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),'utf8');
 const meta=JSON.parse(gunzipSync(Buffer.from(e.trim(),'base64')).toString('utf8'));
 const r=queryTariffBatch(decodeHistoricalSnapshot(e,meta.date),parseTariffBatch(body,meta.date),SOURCE,meta.date);
 assert.deepEqual(r.dados.map(x=>x.te_tusd),[0.74336,0.66061]);assert.equal(r.lote_completo,true);
});
test('HTTP batch JSON, provenance, bounds, read-only partial success and existing routes',async()=>{
 const date=saoPauloDate();let s={...snapshot([row,other]),date,generation:date,source:'aneel-snapshot'};
 let reads=0;const app=express();app.use(express.json());app.use('/tarifas',createTarifasRouter(()=>undefined,()=>{reads++;return s;}));
 // Suppress default error logging in tests while retaining the actual parser status.
 app.use((err,req,res,next)=>res.status(err.status??500).end());
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 const root='http://127.0.0.1:'+server.address().port+'/tarifas',url=root+'/lote';
 const post=(p,u=url)=>fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});
 try{
  const r=await post(body);assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');
  assert.equal(r.headers.get('x-tariff-data-date'),date);assert.equal((await r.json()).lote_completo,true);assert.equal(reads,1);
  assert.equal((await post({consultas:[one,one]})).status,400);assert.equal(reads,1);
  assert.equal((await post(body,url+'?cnpj='+a)).status,400);
  assert.equal((await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain'},body:'invalid'})).status,415);
  assert.equal((await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:'{broken'})).status,400);
  assert.equal((await post({consultas:[{...one,id:'x'.repeat(110000)}]})).status,413);
  const p=await post({consultas:[one,{...two,cnpj:'00000000000000'}]});assert.equal(p.status,200);assert.equal((await p.json()).lote_completo,false);
  assert.equal((await fetch(root+'/historico?cnpj='+a+'&data=2025-01-01')).status,200);
  s=undefined;const unavailable=await post(body);assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('retry-after'),'60');
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
