import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import spec from '../docs/openapi.json' with {type:'json'};
import {createApp} from '../app.js';
import {handleHttpError} from '../middleware/httpContract.js';

async function withServer(app,run){
  const server=app.listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  try{await run('http://127.0.0.1:'+server.address().port);}
  finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
}
async function check(res,status){
  assert.equal(res.status,status);
  assert.match(res.headers.get('content-type'),/^application\/json/);
  const body=await res.json();
  assert.equal(body.sucesso,false);assert.equal(typeof body.erro,'string');
  return body;
}
test('all documented paths reject unsupported methods with JSON and accurate Allow independently of cache',async()=>{
  const previous=global.cachedDistribuidoras;global.cachedDistribuidoras=[];
  try{await withServer(createApp(),async base=>{
    for(const [path,ops] of Object.entries(spec.paths)){
      const [op]=Object.values(ops);
      const url=base+path.replace(/\{([^}]+)\}/g,(_,name)=>op.parameters.find(p=>p.name===name).example);
      const result=await fetch(url,{method:'PUT'});
      await check(result,405);
      const allow=result.headers.get('allow').split(', ');
      assert.ok(allow.includes('OPTIONS'));
      for(const method of Object.keys(ops))assert.ok(allow.includes(method.toUpperCase()),path);
      assert.equal(allow.includes('HEAD'),allow.includes('GET'));
      const options=await fetch(url,{method:'OPTIONS'});
      assert.equal(options.status,204);assert.equal(options.headers.get('allow'),result.headers.get('allow'));assert.equal(await options.text(),'');
    }
    for(const path of ['/unknown','/distribuidoras/missing/nested','/docs/assets/not-published.js'])await check(await fetch(base+path),404);
    const status=await fetch(base+'/DISTRIBUIDORAS/STATUS/');assert.equal(status.status,200);
    const head=await fetch(base+'/distribuidoras/status',{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');
    await check(await fetch(base+'/distribuidoras/estado/DF'),503);
    const noCache=await fetch(base+'/distribuidoras/estado/DF');assert.equal(noCache.headers.get('retry-after'),'60');await noCache.text();
    assert.deepEqual(global.cachedDistribuidoras,[]);
  });}finally{global.cachedDistribuidoras=previous;}
});
test('real REST body parser errors return JSON without reflecting input',async()=>{
  await withServer(createApp(),async base=>{
    const path=base+'/tarifas/consumo/medicoes';
    const send=(body,headers={})=>fetch(path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body});
    const invalid=await check(await send('{private-sentinel'),400);
    assert.doesNotMatch(invalid.erro,/private-sentinel/);
    await check(await send(JSON.stringify({payload:'x'.repeat(103*1024)})),413);
    await check(await send('{}',{'Content-Type':'application/json; charset=iso-8859-1'}),415);
    await check(await send('{}',{'Content-Encoding':'unsupported'}),415);
    await check(await send('{}',{'Content-Type':'text/plain'}),415);
    await check(await fetch(base+'/municipios/%ZZ/distribuidoras'),400);
    const mcp=await fetch(base+'/mcp',{method:'POST',headers:{'Content-Type':'application/json'},body:'{bad'});
    assert.equal(mcp.status,400);assert.equal((await mcp.json()).jsonrpc,'2.0');
    const missing=await fetch(base+'/mcp/unknown',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    assert.equal(missing.status,404);assert.equal((await missing.json()).jsonrpc,'2.0');
  });
});
test('unhandled internal errors are sanitized even in local development',async()=>{
  const app=express();
  app.get('/failure',()=>{throw new Error('private-sentinel /private/path');});
  app.use(handleHttpError);
  await withServer(app,async base=>{
    const res=await fetch(base+'/failure');
    assert.equal(res.headers.get('cache-control'),'no-store');
    const body=await check(res,500);assert.deepEqual(body,{sucesso:false,erro:'Erro interno do servidor.'});
  });
});
