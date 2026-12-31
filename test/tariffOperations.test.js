import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {createMcpRouter} from '../routes/mcp.routes.js';
import {createTarifasRouter} from '../routes/tarifas.routes.js';
import {createTariffOperations} from '../services/tariffOperations.js';
import {createHistoricalCollector} from '../domain/historicalTariffModel.js';
import {saoPauloDate} from '../domain/tariffModel.js';

const today=saoPauloDate(),a='07522669000192',b='02341470000144';
const dims={classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh'};
const common={data:'2025-01-01',...dims};
const row={...dims,cnpj:a,distribuidora:'A',inicio_vigencia:'2024-10-22',fim_vigencia:'2025-10-21',te:.39062,tusd:.35274,resolucao:'REH A'};
const rows=[row,{...row,cnpj:b,distribuidora:'B',te:.3202,tusd:.34041},
  {...row,modalidade:'Branca',posto:'Ponta',te:.60708,tusd:.65422},
  {...row,modalidade:'Branca',posto:'Intermediário',te:.37094,tusd:.46269},
  {...row,modalidade:'Branca',posto:'Fora ponta',te:.37094,tusd:.27116}];
const collect=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});
rows.forEach(r=>collect.add(r));
const historical={...collect.finish({date:today,generation:today}),source:'aneel-snapshot'};
const advanced={date:today,generation:today,source:'aneel-snapshot',rows:[{...row,estados:['DF'],inicio_vigencia:today,fim_vigencia:today}]};
const flags={history:[{mes:'2025-01',tipo:'amarela',valor_adicional_kwh:.01}],announcements:[]};
const paging={pagina:1,limite:20};
const savings={cnpj:a,data:common.data,dias:30,bandeira_aplicavel:true,atual:{potencia_w:'1500',horas_por_dia:'6'},proposto:{potencia_w:'900',horas_por_dia:'6'}};
const profile={cnpj:a,data:common.data,bandeira_aplicavel:true,equipamentos:[{id:'ac',nome:'AC',quantidade:2,potencia_w:'900',horas_por_dia:'4',dias:30}]};
const measurements={cnpj:a,bandeira_aplicavel:true,medicoes:[{dispositivo:'meter',inicio:'2025-01-01T08:00:00-03:00',fim:'2025-01-01T09:00:00-03:00',consumo_wh:1000}]};
const cases=[
  ['search_current_tariffs','/filtro',{uf:'DF',...paging}],
  ['get_historical_tariffs','/historico',{cnpj:a,...common,...paging}],
  ['get_tariff_evolution','/evolucao',{cnpj:a,...dims,data_inicio:'2024-10-22',data_fim:'2025-10-21',...paging}],
  ['compare_distributors','/comparacao',{cnpjs:[a,b],...common}],
  ['simulate_white_tariff','/simulacao/branca',{cnpj:a,data:common.data,classe:dims.classe,subclasse:dims.subclasse,subgrupo:'B1',ponta_kwh:'30',intermediario_kwh:'30',fora_ponta_kwh:'240'}],
  ['batch_tariff_lookup','/lote',{consultas:[{id:'a',cnpj:a,...common},{id:'missing',cnpj:'00000000000000',...common}]},true],
  ['simulate_energy_savings','/simulacao/economia',savings,true],
  ['simulate_energy_savings','/simulacao/retorno',{...savings,investimento_reais:'600'},true],
  ['estimate_equipment_profile','/consumo/equipamentos',profile,true],
  ['analyze_energy_measurements','/consumo/medicoes',measurements,true]
];

async function withAdapters(fn){
  const state={advanced,historical,flags};
  const counts={advanced:0,history:0,flags:0};
  const deps={
    getAdvanced:()=>{counts.advanced++;return state.advanced;},
    getHistory:()=>{counts.history++;return state.historical;},
    getFlags:()=>{counts.flags++;return state.flags;}
  };
  const app=express();app.use(express.json());
  app.use('/tarifas',createTarifasRouter(deps.getAdvanced,deps.getHistory,deps.getFlags));
  app.use('/mcp',createMcpRouter(deps,{burst:100,perSecond:100,maxActive:8}));
  const server=app.listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port;
  const client=new Client({name:'parity-test',version:'1'});
  const rest=(path,input,post=false)=>post?fetch(base+'/tarifas'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}):
    fetch(base+'/tarifas'+path+'?'+new URLSearchParams(input));
  try{
    await client.connect(new StreamableHTTPClientTransport(new URL(base+'/mcp')));
    await fn({state,counts,rest,mcp:(name,args)=>client.callTool({name,arguments:args})});
  }finally{await client.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
}

test('all nine MCP tools match REST business payloads for equivalent inputs',async t=>{
  await withAdapters(async({rest,mcp})=>{
    for(const [name,path,input,post] of cases)await t.test(path,async()=>{
      const r=await rest(path,input,post),m=await mcp(name,input);
      assert.equal(r.status,200);assert.notEqual(m.isError,true);
      assert.equal(r.headers.get('x-tariff-source'),'aneel-snapshot');
      assert.equal(r.headers.get('x-tariff-data-date'),today);
      const {origem_cache,...payload}=m.structuredContent;
      assert.equal(origem_cache,r.headers.get('x-tariff-source'));
      assert.deepEqual(JSON.parse(m.content[0].text),m.structuredContent);
      assert.deepEqual(await r.json(),payload);
    });
  });
});

test('REST and MCP retain different pagination defaults and limits',async()=>{
  await withAdapters(async({rest,mcp})=>{
    const r=await rest('/filtro',{}),m=await mcp('search_current_tariffs',{});
    assert.equal((await r.json()).paginacao.limite,50);
    assert.equal(m.structuredContent.paginacao.limite,20);
    assert.equal((await rest('/filtro',{limite:100})).status,200);
    assert.equal((await mcp('search_current_tariffs',{limite:21})).isError,true);
  });
});

test('invalid shared domain inputs fail before reading snapshots or flags',async()=>{
  await withAdapters(async({rest,mcp,counts})=>{
    const invalid={cnpj:a,data:'2025-02-30'};
    const r=await rest('/historico',invalid),m=await mcp('get_historical_tariffs',invalid);
    assert.equal(r.status,400);assert.equal(m.isError,true);
    assert.equal((await r.json()).erro,m.content[0].text);
    const invalidSavings={...savings,data:'2025-02-30'};
    const rs=await rest('/simulacao/economia',invalidSavings,true),ms=await mcp('simulate_energy_savings',invalidSavings);
    assert.equal(rs.status,400);assert.equal(ms.isError,true);assert.equal((await rs.json()).erro,ms.content[0].text);
    assert.deepEqual(counts,{advanced:0,history:0,flags:0});
  });
});

test('unavailable and stale snapshots retain transport-specific error envelopes',async()=>{
  await withAdapters(async({state,rest,mcp})=>{
    for(const invalid of [undefined,{...historical,date:'2020-01-01'},{...historical,date:'2099-01-01'}]){
      state.historical=invalid;state.advanced=invalid&&{...advanced,date:invalid.date};
      for(const [name,path,input,post] of cases){
        const r=await rest(path,input,post),m=await mcp(name,input);
        assert.equal(r.status,503,path);assert.equal(r.headers.get('retry-after'),'60');
        assert.equal((await r.json()).sucesso,false);assert.equal(m.isError,true);
        assert.match(m.content[0].text,/temporarily unavailable or expired/);
      }
    }
  });
});

test('missing and ambiguous reference tariffs preserve nulls across adapters',async()=>{
  await withAdapters(async({state,rest,mcp})=>{
    const compare=async(input)=>{
      const r=await rest('/simulacao/economia',input,true),m=await mcp('simulate_energy_savings',input);
      assert.equal(r.status,200);assert.notEqual(m.isError,true);
      const result=await r.json(),{origem_cache,...payload}=m.structuredContent;
      assert.deepEqual(result,payload);
      assert.equal(result.estimativa_completa,false);assert.equal(result.dados.economia_mensal,null);
    };
    await compare({...savings,cnpj:'00000000000000'});
    state.historical={...historical,groups:new Map(historical.groups)};
    state.historical.groups.set(a,[...historical.groups.get(a),JSON.stringify({...row,te:.8})]);
    await compare(savings);
    state.historical=historical;state.flags={history:[],announcements:[]};
    await compare(savings);
  });
});

test('one clock and one lazy snapshot per operation, provenance and flag dependency stay explicit',()=>{
  const counts={clock:0,history:0,advanced:0,flags:0};
  const ops=createTariffOperations({
    getToday:()=>{counts.clock++;return today;},
    getAdvanced:()=>{counts.advanced++;return advanced;},
    getHistory:()=>{counts.history++;return historical;},
    getFlags:()=>{counts.flags++;return flags;}
  });
  assert.equal(ops.filter({uf:'DF'}).kind,'ok');
  assert.deepEqual(counts,{clock:1,history:0,advanced:1,flags:0});
  assert.equal(ops.history({cnpj:a,data:'2025-02-30'}).kind,'invalid');
  assert.deepEqual(counts,{clock:2,history:0,advanced:1,flags:0});
  const result=ops.savings(savings);
  assert.equal(result.kind,'ok');assert.equal(result.date,today);assert.equal(result.source,'aneel-snapshot');
  assert.deepEqual(counts,{clock:3,history:1,advanced:1,flags:1});
  assert.equal(ops.payback(savings).kind,'invalid');
  assert.deepEqual(counts,{clock:4,history:1,advanced:1,flags:1});
});
