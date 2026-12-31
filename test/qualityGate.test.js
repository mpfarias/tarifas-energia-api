import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {createApp} from '../app.js';
import {officialFilters,saoPauloDate} from '../domain/tariffModel.js';
import {createResidentialCache} from '../services/cacheService.js';

const read = name => readFileSync(new URL('../'+name,import.meta.url),'utf8');
const spec=JSON.parse(read('docs/openapi.json'));
function normalized(path){return path.split('?')[0].replace(/:([\w]+)/g,'{$1}');}
test('both README endpoint tables match every OpenAPI operation plus documentation and MCP routes',()=>{
  const expected=Object.entries(spec.paths).flatMap(([path,ops])=>Object.keys(ops)
    .filter(method=>['get','post','put','patch','delete','head','options'].includes(method))
    .map(method=>`${method.toUpperCase()} ${path}`));
  expected.push('GET /docs','GET /openapi.json','POST /mcp');
  const tools=['search_current_tariffs','get_historical_tariffs','get_tariff_evolution','compare_distributors','simulate_white_tariff','estimate_equipment_profile','analyze_energy_measurements','simulate_energy_savings','batch_tariff_lookup'];
  for(const file of ['README.md','README.pt-BR.md']){
    const content=read(file);
    const actual=[...content.matchAll(/^\| (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \| `([^`]+)` \|/gm)].map(m=>`${m[1]} ${normalized(m[2])}`);
    assert.equal(new Set(actual).size,actual.length,`${file}: duplicate endpoint`);
    assert.deepEqual(actual.sort(),expected.sort(),`${file}: endpoint table differs from OpenAPI`);
    const documentedTools=[...content.matchAll(/^\| `([a-z]+(?:_[a-z]+)+)` \|[^\n]+\| (?:GET|POST) `\/tarifas\//gm)].map(m=>m[1]);
    assert.deepEqual(documentedTools.sort(),tools.sort(),`${file}: MCP tool table`);
    for(const command of ['npm run verify','npm run verify:production'])assert.ok(content.includes('`'+command+'`'),`${file}: missing ${command}`);
  }
});

test('bounded local performance smoke: 32 requests in waves of eight, correct output and no cache mutation',{timeout:30000},async t=>{
  const today=saoPauloDate();
  const records=[{...officialFilters,SigAgente:'Fixture',NumCNPJDistribuidora:'07522669000192',DatInicioVigencia:today,DatFimVigencia:today,VlrTE:300,VlrTUSD:400}];
  const cache=createResidentialCache({capture:{retrieved_on:today,records}});
  cache.initialize();
  const snapshot=cache.getSnapshot(),before=structuredClone(snapshot);
  const server=createApp({getResidentialSnapshot:cache.getSnapshot}).listen(0,'127.0.0.1');
  await new Promise((res,rej)=>{server.once('listening',res);server.once('error',rej);});
  const base=`http://127.0.0.1:${server.address().port}`;
  const samples=[];
  try{
    const warm=await fetch(base+'/distribuidoras/estado/DF',{signal:AbortSignal.timeout(5000)});
    assert.equal(warm.status,200);await warm.json();
    for(let wave=0;wave<4;wave++)await Promise.all(Array.from({length:8},async()=>{
      const start=performance.now();
      const r=await fetch(base+'/distribuidoras/estado/DF',{signal:AbortSignal.timeout(5000)});
      assert.equal(r.status,200);
      const body=await r.json();assert.equal(body.dados[0].tarifa_energia_kwh,.3);assert.equal(body.dados[0].tarifa_uso_kwh,.4);
      samples.push(performance.now()-start);
    }));
    samples.sort((a,b)=>a-b);
    const p95=samples[Math.ceil(.95*samples.length)-1];
    t.diagnostic(`local fixture: ${samples.length} requests, p95 ${p95.toFixed(1)} ms (5 s smoke timeout, not production SLA)`);
    assert.equal(cache.getSnapshot(),snapshot);assert.deepEqual(snapshot,before);
  }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
