import metadata from '../package.json' with { type: 'json' };
import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {createMcpRouter} from '../routes/mcp.routes.js';
import {createHistoricalCollector} from '../services/historicalTariffModel.js';
import {saoPauloDate} from '../services/tariffModel.js';

const a='07522669000192',b='02341470000144',today=saoPauloDate();
const dims={classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh'};
const common={data:'2025-01-01',...dims};
const row={...dims,cnpj:a,distribuidora:'A',inicio_vigencia:'2024-10-22',fim_vigencia:'2025-10-21',te:0.39062,tusd:0.35274,resolucao:'REH A'};
const rows=[row,{...row,cnpj:b,distribuidora:'B',te:0.3202,tusd:0.34041},
 {...row,modalidade:'Branca',posto:'Ponta',te:0.60708,tusd:0.65422},
 {...row,modalidade:'Branca',posto:'Intermediário',te:0.37094,tusd:0.46269},
 {...row,modalidade:'Branca',posto:'Fora ponta',te:0.37094,tusd:0.27116}];
const collector=createHistoricalCollector(r=>r,{minSourceRows:1,minTariffs:1,minDistributors:1});
rows.forEach(r=>collector.add(r));
const history={...collector.finish({date:today,generation:today}),source:'aneel-snapshot'};
const advanced={date:today,generation:today,source:'aneel-snapshot',rows:[{...row,estados:['DF'],inicio_vigencia:today,fim_vigencia:today}]};
async function start(deps){
  const app=express();app.use('/mcp',createMcpRouter(deps));
  const server=app.listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  return {url:'http://127.0.0.1:'+server.address().port+'/mcp',close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
test('real MCP SDK handshake, discovery, all nine read-only tools and strict schemas',async()=>{
  let h=history,s=advanced;
  const server=await start({getAdvanced:()=>s,getHistory:()=>h});
  const client=new Client({name:'test-client',version:'1.0.0'});
  const invoke=async(name,args)=>client.callTool({name,arguments:args});
  const read=async(name,args)=>{
    const r=await invoke(name,args);assert.notEqual(r.isError,true,JSON.stringify(r));
    assert.deepEqual(JSON.parse(r.content[0].text),r.structuredContent);
    assert.equal(r.structuredContent.origem_cache,'aneel-snapshot');return r.structuredContent;
  };
  try{
    await client.connect(new StreamableHTTPClientTransport(new URL(server.url)));
    assert.deepEqual(client.getServerVersion(),{name:'tarifas-energia-api',version:metadata.version});
    const {tools}=await client.listTools();
    assert.deepEqual(tools.map(t=>t.name).sort(),['analyze_energy_measurements','batch_tariff_lookup','compare_distributors','estimate_equipment_profile','get_historical_tariffs','get_tariff_evolution','search_current_tariffs','simulate_energy_savings','simulate_white_tariff']);
    for(const t of tools){assert.equal(t.annotations.readOnlyHint,true);assert.equal(t.annotations.destructiveHint,false);assert.equal(t.inputSchema.additionalProperties,false);}
    assert.equal((await read('search_current_tariffs',{uf:'DF',limite:1})).dados[0].cnpj,a);
    assert.equal((await read('get_historical_tariffs',{cnpj:a,...common})).dados[0].te,0.39062);
    const evo=await read('get_tariff_evolution',{cnpj:a,...dims,data_inicio:'2024-10-22',data_fim:'2025-10-21'});
    assert.equal(evo.dados[0].te,0.39062);
    const comp=await read('compare_distributors',{cnpjs:[a,b],...common});
    assert.deepEqual(comp.dados.map(x=>x.te_tusd),[0.74336,0.66061]);
    const white=await read('simulate_white_tariff',{cnpj:a,data:common.data,classe:dims.classe,subclasse:dims.subclasse,subgrupo:'B1',ponta_kwh:'30',intermediario_kwh:'30',fora_ponta_kwh:'240'});
    assert.equal(white.valores_estimados.branca,216.95);
    const savings={cnpj:a,data:common.data,dias:30,bandeira_aplicavel:false,atual:{potencia_w:'1500',horas_por_dia:'6'},proposto:{potencia_w:'900',horas_por_dia:'6'},investimento_reais:'600'};
    const saving=await read('simulate_energy_savings',savings);assert.equal(saving.dados.economia_mensal,80.28);assert.equal(saving.dados.retorno.meses,7.47);
    assert.equal((await invoke('simulate_energy_savings',{...savings,atual:{...savings.atual,unexpected:1}})).isError,true);
    const profile={cnpj:a,data:common.data,bandeira_aplicavel:false,equipamentos:[{id:'ar',nome:'AC',quantidade:2,potencia_w:'900',horas_por_dia:'4',dias:30}]};
    const prof=await read('estimate_equipment_profile',profile);assert.equal(prof.dados.consumo_mensal_kwh,216);assert.equal(prof.dados.custo_mensal,160.57);assert.equal(prof.dados.maior_consumidor_id,'ar');
    assert.equal((await invoke('estimate_equipment_profile',{...profile,equipamentos:[profile.equipamentos[0],profile.equipamentos[0]]})).isError,true);
    const measurement={cnpj:a,bandeira_aplicavel:false,medicoes:[{dispositivo:'meter-1',inicio:'2025-01-01T08:00:00-03:00',fim:'2025-01-01T09:00:00-03:00',consumo_wh:1000}]};
    const measured=await read('analyze_energy_measurements',measurement);assert.equal(measured.dados.consumo_kwh,1);assert.equal(measured.dados.custo_estimado,.74);
    assert.equal((await invoke('analyze_energy_measurements',{...measurement,medicoes:[measurement.medicoes[0],measurement.medicoes[0]]})).isError,true);
    const batch=await read('batch_tariff_lookup',{consultas:[{id:'a',cnpj:a,...common},{id:'missing',cnpj:'00000000000000',...common}]});
    assert.equal(batch.lote_completo,false);assert.equal(batch.dados[1].te_tusd,null);
    for(const [name,args] of [['search_current_tariffs',{limite:21}],['search_current_tariffs',{unexpected:true}],['get_historical_tariffs',{cnpj:a,data:'2025-02-30'}],['simulate_white_tariff',{cnpj:a}],['batch_tariff_lookup',{consultas:Array.from({length:21},(_,i)=>({id:String(i),cnpj:a,...common}))}],['compare_distributors',{cnpjs:[a,a],...common}],['refresh_cache',{}]]){
      assert.equal((await invoke(name,args)).isError,true,name);
    }
    h=undefined;s=undefined;
    assert.equal((await invoke('get_historical_tariffs',{cnpj:a,...common})).isError,true);
    assert.equal((await invoke('search_current_tariffs',{})).isError,true);
  }finally{await client.close();await server.close();}
});
test('MCP HTTP rejects non-POST, foreign origins, malformed and oversized messages',async()=>{
  const server=await start({getAdvanced:()=>advanced,getHistory:()=>history});
  const init={jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}}};
  const headers={'Content-Type':'application/json','Accept':'application/json, text/event-stream'};
  const post=(body,extra={},suffix='')=>fetch(server.url+suffix,{method:'POST',headers:{...headers,...extra},body});
  try{
    for(const method of ['GET','DELETE','OPTIONS'])assert.equal((await fetch(server.url,{method})).status,405);
    assert.equal((await post(JSON.stringify(init),{Origin:'https://evil.example'})).status,403);
    assert.equal((await post(JSON.stringify(init),{},'?extra=1')).status,400);
    assert.equal((await post('x',{'Content-Type':'text/plain'})).status,415);
    assert.equal((await post('{bad')).status,400);
    assert.equal((await post(JSON.stringify([init]))).status,400);
    assert.equal((await post(JSON.stringify({x:'a'.repeat(33000)}))).status,413);
    assert.equal((await post(JSON.stringify(init),{'Content-Encoding':'gzip'})).status,415);
    const r=await post(JSON.stringify(init));
    assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(r.headers.get('mcp-session-id'),null);
    assert.equal((await r.json()).result.protocolVersion,'2025-11-25');
  }finally{await server.close();}
});
