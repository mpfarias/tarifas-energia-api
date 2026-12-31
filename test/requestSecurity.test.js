import http from 'node:http';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {createApp} from '../app.js';
import {createRequestBudget} from '../middleware/requestSecurity.js';

async function withServer(app,run){
  const server=app.listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  try{await run('http://127.0.0.1:'+server.address().port);}
  finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
}

test('budget has constant state, bounds active requests, refills, handles disconnect and double finish',()=>{
  let time=0;
  const acquire=createRequestBudget({burst:3,perSecond:2,maxActive:2,now:()=>time});
  const first=new EventEmitter(),second=new EventEmitter(),third=new EventEmitter();
  assert.equal(acquire(first),true);assert.equal(acquire(second),true);
  assert.equal(acquire(third),false);
  first.emit('close');first.emit('finish');
  assert.equal(acquire(third),true);
  second.emit('finish');third.emit('finish');
  assert.equal(acquire(new EventEmitter()),false);
  time=499;assert.equal(acquire(new EventEmitter()),false);
  time=500;const fourth=new EventEmitter();assert.equal(acquire(fourth),true);fourth.emit('finish');
  time=100000;const a=new EventEmitter(),b=new EventEmitter();assert.equal(acquire(a),true);assert.equal(acquire(b),true);
  assert.equal(acquire(new EventEmitter()),false);a.emit('finish');b.emit('close');
  const c=new EventEmitter();assert.equal(acquire(c),true);c.emit('finish');
  assert.equal(acquire(new EventEmitter()),false);
});

test('public REST CORS honors route methods with no credentials, preserves docs CSP and MCP isolation',async()=>{
  await withServer(createApp(),async base=>{
    const origin='https://integration.example';
    for(const path of ['/distribuidoras/status','/not-found']){
      const r=await fetch(base+path,{headers:{Origin:origin}});
      assert.equal(r.headers.get('access-control-allow-origin'),'*');
      assert.equal(r.headers.get('access-control-allow-credentials'),null);
      assert.match(r.headers.get('access-control-expose-headers'),/X-Tariff-Data-Date/);
      assert.equal(r.headers.get('x-powered-by'),null);
      assert.equal(r.headers.get('x-content-type-options'),'nosniff');
      assert.equal(r.headers.get('x-frame-options'),'DENY');
      assert.equal(r.headers.get('referrer-policy'),'no-referrer');
      assert.match(r.headers.get('content-security-policy'),/default-src 'none'/);await r.text();
    }
    const options=await fetch(base+'/tarifas/consumo/medicoes',{method:'OPTIONS',headers:{
      Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}});
    assert.equal(options.status,204);assert.equal(options.headers.get('access-control-allow-origin'),'*');
    assert.equal(options.headers.get('access-control-allow-methods'),options.headers.get('allow'));
    assert.match(options.headers.get('access-control-allow-methods'),/POST/);
    assert.doesNotMatch(options.headers.get('access-control-allow-methods'),/PUT|DELETE/);
    assert.equal(options.headers.get('access-control-allow-headers'),'Content-Type');
    assert.equal(options.headers.get('access-control-allow-credentials'),null);
    const docs=await fetch(base+'/docs',{headers:{Origin:origin}});
    assert.equal(docs.status,200);assert.match(docs.headers.get('content-security-policy'),/script-src 'self'/);
    assert.equal(docs.headers.get('access-control-allow-origin'),null);await docs.text();
    const mcp=await fetch(base+'/mcp',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'});
    assert.equal(mcp.status,403);assert.equal(mcp.headers.get('access-control-allow-origin'),null);assert.equal((await mcp.json()).jsonrpc,'2.0');
  });
});

test('REST rate cap survives spoofed forwarding headers; status and OPTIONS stay available; process refills',async()=>{
  let time=0;
  await withServer(createApp({restBudget:{burst:2,perSecond:1,maxActive:2,now:()=>time}}),async base=>{
    for(const ip of ['192.0.2.1','192.0.2.2']){
      const r=await fetch(base+'/distribuidoras/bandeira/historico',{headers:{'X-Forwarded-For':ip}});assert.equal(r.status,200);await r.text();
    }
    const r=await fetch(base+'/distribuidoras/bandeira/historico',{headers:{'X-Forwarded-For':'192.0.2.3'}});
    assert.equal(r.status,429);assert.equal(r.headers.get('retry-after'),'1');assert.equal(r.headers.get('cache-control'),'no-store');
    assert.equal(r.headers.get('access-control-allow-origin'),'*');assert.equal((await r.json()).sucesso,false);
    const status=await fetch(base+'/distribuidoras/status');assert.equal(status.status,200);await status.text();
    assert.equal((await fetch(base+'/tarifas/lote',{method:'OPTIONS'})).status,204);
    time=1000;const next=await fetch(base+'/distribuidoras/bandeira/historico');assert.equal(next.status,200);await next.text();
    const tooLong=await fetch(base+'/distribuidoras/buscar?nome='+'x'.repeat(8192));
    assert.equal(tooLong.status,414);assert.equal((await tooLong.json()).sucesso,false);
  });
});

test('MCP has a separate budget and retains JSON-RPC and no CORS when throttled',async()=>{
  await withServer(createApp({mcpBudget:{burst:1,perSecond:1,maxActive:1,now:()=>0}}),async base=>{
    const post=()=>fetch(base+'/mcp',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json, text/event-stream'},body:'{bad'});
    const invalid=await post();assert.equal(invalid.status,400);await invalid.text();
    const rejected=await post();assert.equal(rejected.status,429);assert.equal(rejected.headers.get('retry-after'),'1');
    assert.equal(rejected.headers.get('cache-control'),'no-store');assert.equal(rejected.headers.get('access-control-allow-origin'),null);
    assert.equal((await rejected.json()).jsonrpc,'2.0');
    const rest=await fetch(base+'/distribuidoras/bandeira/historico');assert.equal(rest.status,200);await rest.text();
  });
});

test('real incomplete REST body occupies one slot and disconnect releases it',async()=>{
  const app=createApp({restBudget:{burst:10,perSecond:1,maxActive:1,now:()=>0}});
  const server=app.listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port;
  const entered=new Promise(resolve=>server.once('request',(req,res)=>resolve(res)));
  const slow=http.request(base+'/tarifas/consumo/medicoes',{method:'POST',headers:{'Content-Type':'application/json','Content-Length':'100'}});
  slow.on('error',()=>{});slow.write('{');
  try{
    const held=await entered;
    const rejected=await fetch(base+'/distribuidoras/bandeira/historico');
    assert.equal(rejected.status,429);await rejected.text();
    const closed=new Promise(r=>held.once('close',r));slow.destroy();await closed;
    const recovered=await fetch(base+'/distribuidoras/bandeira/historico');
    assert.equal(recovered.status,200);await recovered.text();
  }finally{
    slow.destroy();server.closeAllConnections();await new Promise(r=>server.close(r));
  }
});

test('the six docs routes share a separate limit; spoofed IPs cannot evade it and REST remains available',async()=>{
  const paths=['/docs','/openapi.json','/docs/init.js','/docs/theme.css','/docs/assets/swagger-ui.css','/docs/assets/swagger-ui-bundle.js'];
  const throttled=[];
  const app=createApp({docsBudget:{limit:6,windowMs:10000},restBudget:{burst:1,perSecond:1,maxActive:1,now:()=>0},onThrottle:kind=>throttled.push(kind)});
  await withServer(app,async base=>{
    for(const path of paths){
      const r=await fetch(base+path,{headers:{'X-Forwarded-For':'192.0.2.1'}});
      assert.equal(r.status,200,path);await r.arrayBuffer();
    }
    for(const [i,path] of paths.entries()){
      const r=await fetch(base+path,{headers:{'X-Forwarded-For':'192.0.2.'+(i+2)}});
      assert.equal(r.status,429,path);
      assert.ok(Number(r.headers.get('retry-after'))>=1);assert.equal(r.headers.get('cache-control'),'no-store');
      assert.equal((await r.json()).sucesso,false);
    }
    const head=await fetch(base+'/docs',{method:'HEAD'});
    assert.equal(head.status,429);assert.equal(await head.text(),'');
    const options=await fetch(base+'/docs',{method:'OPTIONS'});assert.equal(options.status,204);
    const data=await fetch(base+'/distribuidoras/bandeira/historico');assert.equal(data.status,200);await data.text();
    const data2=await fetch(base+'/distribuidoras/bandeira/historico');assert.equal(data2.status,429);await data2.text();
    const health=await fetch(base+'/distribuidoras/status');assert.equal(health.status,200);await health.text();
    assert.deepEqual(throttled,[...Array(7).fill('docs'),'rest']);
  });
});

test('documentation limiter is isolated per instance and preserves HEAD and conditional file responses',async()=>{
  await withServer(createApp({docsBudget:{limit:4,windowMs:10000}}),async base=>{
    const first=await fetch(base+'/docs');assert.equal(first.status,200);
    const etag=first.headers.get('etag');assert.ok(etag);await first.text();
    const conditional=await fetch(base+'/docs',{cache:'force-cache',headers:{'If-None-Match':etag}});assert.equal(conditional.status,304);
    const head=await fetch(base+'/docs',{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');
    const range=await fetch(base+'/docs',{headers:{Range:'bytes=0-9'}});assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,10);
    const limited=await fetch(base+'/docs');assert.equal(limited.status,429);await limited.text();
  });
  await withServer(createApp({docsBudget:{limit:1,windowMs:10000}}),async base=>{
    const r=await fetch(base+'/docs');assert.equal(r.status,200);await r.text();
    const blocked=await fetch(base+'/docs');assert.equal(blocked.status,429);await blocked.text();
  });
});
