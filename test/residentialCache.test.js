import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createResidentialCache} from '../services/cacheService.js';
import {officialFilters,saoPauloDate} from '../domain/tariffModel.js';
import {createApp} from '../app.js';
import express from 'express';
import {createIdentifiersRouter} from '../routes/identificadores.routes.js';

const day='2026-12-31';
const record=(name='Fixture',end='2027-01-20')=>({...officialFilters,_id:1,SigAgente:name,
  NumCNPJDistribuidora:'07522669000192',DatInicioVigencia:day,DatFimVigencia:end,VlrTE:300,VlrTUSD:400});
const capture=rows=>({retrieved_on:day,records:rows});

test('private cache publishes immutable rows and provenance atomically, coalesces refresh and isolates instances',async()=>{
  let now=day, calls=0, release, started;
  const loading=new Promise(resolve=>{started=resolve;});
  const source=[record()];
  const cache=createResidentialCache({capture:capture(source),today:()=>now,load:()=>{
    calls++;started();return new Promise(resolve=>{release=resolve;});
  }});
  const independent=createResidentialCache({capture:capture([]),today:()=>now});
  assert.deepEqual(cache.getSnapshot(),{rows:[],source:null});
  cache.initialize();independent.initialize();
  const old=cache.getSnapshot();
  assert.deepEqual(old.source,{type:'aneel-snapshot',date:day});
  assert.equal(old.rows[0].tarifa_energia_kwh,.3);
  assert.deepEqual(independent.getSnapshot(),{rows:[],source:null});
  source[0].VlrTE=999;
  assert.equal(old.rows[0].tarifa_energia_kwh,.3);
  for(const mutate of [()=>old.rows.push({}),()=>{old.rows[0].tarifa_energia_kwh=9;},()=>old.rows[0].estados.push('XX'),()=>{old.source.date='1999-01-01';},()=>{old.rows=[];}])assert.throws(mutate,TypeError);
  const first=cache.refresh(),second=cache.refresh();
  assert.equal(first,second);await loading;
  assert.equal(calls,1);assert.equal(cache.getSnapshot(),old);
  now='2027-01-01';
  const updated={...record(),VlrTE:310};release([updated]);await first;
  const next=cache.getSnapshot();
  assert.notEqual(next,old);assert.equal(next.rows[0].tarifa_energia_kwh,.31);
  assert.deepEqual(next.source,{type:'aneel-live',date:now});
  assert.equal(old.rows[0].tarifa_energia_kwh,.3);assert.equal(old.source.date,day);
  updated.VlrTE=999;assert.equal(cache.getSnapshot(),next);
  cache.initialize();assert.equal(cache.getSnapshot(),next);
});

test('read freshness boundary and row expiry are enforced without mutating prior captures',()=>{
  let now=day;
  const cache=createResidentialCache({capture:capture([record('Short',day),record('Long')]),today:()=>now});
  cache.initialize();const old=cache.getSnapshot();assert.equal(old.rows.length,2);
  now='2027-01-01';const filtered=cache.getSnapshot();assert.deepEqual(filtered.rows.map(x=>x.slug),['long']);
  assert.ok(Object.isFrozen(filtered.rows));assert.equal(old.rows.length,2);
  now='2027-01-07';assert.equal(cache.getSnapshot().rows.length,1);
  now='2027-01-08';assert.deepEqual(cache.getSnapshot().rows,[]);
  now='2026-12-30';assert.deepEqual(cache.getSnapshot().rows,[]);
  now='invalid';assert.deepEqual(cache.getSnapshot().rows,[]);
  assert.equal(old.rows.length,2);
  const expired=createResidentialCache({capture:capture([record()]),today:()=> '2027-01-08'});
  expired.initialize();assert.deepEqual(expired.getSnapshot(),{rows:[],source:null});
});

test('HTTP requests read one coherent cache snapshot, keep provenance and return 503 after expiry',async()=>{
  // Use a date relative to the actual clock so the legacy calculation/identity
  // contract remains valid whenever this offline test runs.
  const actual=saoPauloDate();let now=actual,reads=0;
  const row={...record(),DatInicioVigencia:actual,DatFimVigencia:actual};
  const cache=createResidentialCache({capture:{retrieved_on:actual,records:[row]},today:()=>now,load:async()=>[{...row,VlrTE:310}]});
  cache.initialize();
  const server=createApp({getResidentialSnapshot:()=>{reads++;return cache.getSnapshot();}}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  try{
    const request=async(path,source,te)=>{
      const r=await fetch(base+path);assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),source);assert.equal(r.headers.get('x-tariff-data-date'),actual);
      const payload=(await r.json()).dados;assert.equal(Array.isArray(payload)?payload[0].tarifa_energia_kwh:payload.tarifa_energia_kwh,te);
    };
    await request('/distribuidoras','aneel-snapshot',.3);assert.equal(reads,1);
    const retired=await fetch(base+'/carregar-cache');assert.equal(retired.status,410);await retired.text();
    const status=await fetch(base+'/distribuidoras/status');assert.equal(status.status,200);await status.text();assert.equal(reads,1);
    await cache.refresh();
    await Promise.all(Array.from({length:8},()=>request('/distribuidoras/fixture','aneel-live',.31)));assert.equal(reads,9);
    for(const [path,expected] of [
      ['/distribuidoras/cache',['Fixture']],['/distribuidoras/slugs',['fixture']],
      ['/distribuidoras/selecionaveis',[{nome:'Fixture',slug:'fixture'}]]
    ]){const r=await fetch(base+path);assert.equal(r.status,200);assert.equal(r.headers.get('x-tariff-source'),'aneel-live');assert.deepEqual((await r.json()).dados,expected);}
    await request('/distribuidoras/buscar?nome=Fix','aneel-live',.31);
    for(const [path,status] of [['/distribuidoras/buscar',400],['/distribuidoras/buscar?nome=absent',404],['/distribuidoras/absent',404]]){const r=await fetch(base+path);assert.equal(r.status,status);await r.text();}
    now=new Date(Date.parse(actual)+86400000).toISOString().slice(0,10);
    const unavailable=await fetch(base+'/distribuidoras/fixture');assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('retry-after'),'60');assert.equal(unavailable.headers.get('x-tariff-source'),null);await unavailable.text();
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});


test('identifier lookup reads the residential provider and excludes stale legacy aliases',async()=>{
  const actual=saoPauloDate();let now=actual;
  const row={...record('Unique Legacy Alias'),DatInicioVigencia:actual,DatFimVigencia:actual};
  const cache=createResidentialCache({capture:{retrieved_on:actual,records:[row]},today:()=>now});cache.initialize();
  const advanced={date:actual,generation:actual,source:'aneel-snapshot',rows:[{cnpj:row.NumCNPJDistribuidora,distribuidora:'Advanced Name',inicio_vigencia:actual,fim_vigencia:actual}]};
  const app=express();app.use('/identificadores',createIdentifiersRouter(()=>advanced,cache.getSnapshot));
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  const base='http://127.0.0.1:'+server.address().port+'/identificadores/distribuidoras?identificador=';
  try{
    const found=await fetch(base+'unique-legacy-alias');assert.equal(found.status,200);
    const body=await found.json();assert.deepEqual(body.dados.slugs_legados,['unique-legacy-alias']);assert.equal(body.fonte.cache_residencial.data_coleta,actual);
    now=new Date(Date.parse(actual)+86400000).toISOString().slice(0,10);
    const missing=await fetch(base+'unique-legacy-alias');assert.equal(missing.status,404);await missing.text();
    const byCnpj=await fetch(base+row.NumCNPJDistribuidora);assert.equal(byCnpj.status,200);assert.deepEqual((await byCnpj.json()).dados.slugs_legados,[]);
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
