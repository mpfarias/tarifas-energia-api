import {test} from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {createApp,createApiServer} from '../app.js';
import {createSecurityCounters} from '../middleware/requestSecurity.js';
import {datastore} from '../services/aneelService.js';

const flags='0591b8f6-fe54-437b-b72b-1aa2efd46e42';
const rows=(start,n)=>Array.from({length:n},(_,i)=>({_id:start+i}));
const page=(records,total)=>({data:{success:true,result:{records,total}}});
function mock(pages){
  const calls=[];
  return {calls,async get(url,opts){calls.push({url,opts});return pages.shift();}};
}
test('official datastore accepts complete ordered pages and a common deadline, rejects arbitrary source',async()=>{
  const http=mock([page(rows(1,1000),1001),page(rows(1001,1),1001)]);
  const result=await datastore(flags,{},http);
  assert.equal(result.length,1001);
  assert.deepEqual(http.calls.map(c=>c.opts.params.offset),[0,1000]);
  assert.ok(http.calls.every(c=>c.url==='https://dadosabertos.aneel.gov.br/api/3/action/datastore_search'));
  assert.equal(http.calls[0].opts.signal,http.calls[1].opts.signal);
  await assert.rejects(datastore('invalid',{},http),/Unexpected ANEEL resource/);
  assert.equal(http.calls.length,2);
});
test('official datastore rejects partial, oversized, repeated, invalid and inconsistent pages',async()=>{
  for(const items of [
    [page(rows(1,2),5)],
    [page(rows(1,1001),1001)],
    [page([{_id:1},{_id:1}],2)],
    [page([{_id:'1'}],1)],
    [page([null],1)],
    [page(rows(1,1000),1001),page(rows(1001,1),1002)],
    [page(rows(1,1000),1001),page(rows(1000,1),1001)],
    [page([],20001)],
  ])await assert.rejects(datastore(flags,{},mock(items)));
});
test('aggregate response byte ceiling rejects unexpected upstream record size',async()=>{
  const data='x'.repeat(7*1024*1024);
  const batch=(start,n)=>page(rows(start,n).map(r=>({...r,payload:data})),n);
  await assert.rejects(datastore(flags,{},mock([batch(1,5)])),/aggregate size limit/);
});
test('HTTP server bounds slow bodies and releases capacity after 408, only local socket',async()=>{
  const server=createApiServer(createApp({restBudget:{burst:10,perSecond:1,maxActive:1}}),{headersTimeout:100,requestTimeout:200,connectionsCheckingInterval:25});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const port=server.address().port;
  const socket=net.createConnection({port,host:'127.0.0.1'});
  try{
    const response=await new Promise((resolve,reject)=>{
      let buffer='';
      socket.setTimeout(3000,()=>{socket.destroy();reject(new Error('timeout waiting for 408'));});
      socket.on('connect',()=>socket.write('POST /tarifas/consumo/medicoes HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: 100\r\n\r\n{'));
      socket.on('data',chunk=>buffer+=chunk);
      socket.on('end',()=>resolve(buffer));socket.on('error',reject);
    });
    assert.match(response,/HTTP\/1\.1 408/);
    const result=await fetch('http://127.0.0.1:'+port+'/distribuidoras/bandeira/historico');
    assert.equal(result.status,200);await result.text();
  }finally{socket.destroy();server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('aggregate monitoring records separate budgets and resets without user data',async()=>{
  const c=createSecurityCounters();
  const app=createApp({restBudget:{burst:1,perSecond:1,maxActive:1,now:()=>0},mcpBudget:{burst:1,perSecond:1,maxActive:1,now:()=>0},onThrottle:c.record});
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port;
  try{
    const get=()=>fetch(base+'/distribuidoras/bandeira/historico');
    const post=()=>fetch(base+'/mcp',{method:'POST',headers:{'Content-Type':'application/json'},body:'{bad'});
    for(const [f,status] of [[get,200],[get,429],[post,400],[post,429]]){
      const r=await f();assert.equal(r.status,status);await r.text();
    }
    c.record('unknown');assert.deepEqual(c.drain(),{rest:1,mcp:1,docs:0});assert.deepEqual(c.drain(),{rest:0,mcp:0,docs:0});
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('malformed and injection-shaped input cannot alter prototypes or trigger an external fetch',async()=>{
  const server=createApp().listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port;
  try{
    for(const q of ['?__proto__=x','?constructor=x','?uf%5B%5D=DF','?uf=DF&uf=SP','?url=https%3A%2F%2Fexample.invalid','?pagina=1e9','?limite=101']){
      const r=await fetch(base+'/tarifas/filtro'+q);assert.equal(r.status,400,q);assert.equal((await r.json()).sucesso,false);
    }
    const payload='{"__proto__":{"polluted":true},"consultas":[]}';
    const r=await fetch(base+'/tarifas/lote',{method:'POST',headers:{'Content-Type':'application/json'},body:payload});
    assert.equal(r.status,400);assert.equal(r.headers.get('cache-control'),'no-store');await r.text();
    assert.equal({}.polluted,undefined);
    const dormant=await fetch(base+'/distribuidoras/dinamico?url=https%3A%2F%2Fexample.invalid');
    assert.ok([404,503].includes(dormant.status));await dormant.text();
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
