import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../app.js';

test('actual HTTP app retires manual cache refresh for all client methods without mutating cache', async () => {
  const old=global.cachedDistribuidoras,oldSource=global.tariffCacheSource;
  const rows=Object.freeze([{slug:'sentinel'}]),source=Object.freeze({type:'test',date:'2025-01-01'});
  global.cachedDistribuidoras=rows;
  global.tariffCacheSource=source;
  const server=createApp().listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  try{
    for (const method of ['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS']) {
      const res=await fetch(base+'/carregar-cache?force=true',{method,headers:{'Content-Type':'application/json'},...(['POST','PUT','PATCH'].includes(method)?{body:'{malformed'}:{})});
      assert.equal(res.status,410,method);
      assert.equal(res.headers.get('cache-control'),'no-store');
      assert.match(res.headers.get('content-type'),/application\/json/);
      if(method==='HEAD')assert.equal(await res.text(),'');
      else assert.deepEqual(await res.json(),{sucesso:false,erro:'Rota descontinuada. O cache é atualizado automaticamente. Consulte /distribuidoras/status.'});
    }
    for (const path of ['/CARREGAR-CACHE','/carregar-cache/']) {
      const res=await fetch(base+path);assert.equal(res.status,410);await res.text();
    }
    assert.equal(global.cachedDistribuidoras,rows);
    assert.equal(global.tariffCacheSource,source);
    const status=await fetch(base+'/distribuidoras/status');
    assert.equal(status.status,200);assert.equal((await status.json()).dados.status,'ok');
    const spec=await fetch(base+'/openapi.json');assert.equal(spec.status,200);
    assert.equal(Object.hasOwn((await spec.json()).paths,'/carregar-cache'),false);
  }finally{
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
    global.cachedDistribuidoras=old;global.tariffCacheSource=oldSource;
  }
});
