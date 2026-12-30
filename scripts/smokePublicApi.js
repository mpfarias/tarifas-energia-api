import metadata from '../package.json' with { type: 'json' };
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import SwaggerParser from '@apidevtools/swagger-parser';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const root='https://tarifas-energia-api.onrender.com';
const get=(path,opts={})=>fetch(root+path,{signal:AbortSignal.timeout(60000),...opts});
let count=0;const ok=label=>{console.log('PASS',label);count++};
const local=JSON.parse(await readFile(new URL('../docs/openapi.json',import.meta.url),'utf8'));
const specResponse=await get('/openapi.json');assert.equal(specResponse.status,200);
const spec=await specResponse.json();assert.equal(spec.info.version,metadata.version);assert.deepEqual(spec,local);ok('deployed OpenAPI spec matches committed content');
// Only probe the retired route after matching the deployment's updated OpenAPI.
assert.match(spec.info.description,/carregar-cache foi descontinuada/);
const retired=await get('/carregar-cache');assert.equal(retired.status,410);assert.equal(retired.headers.get('cache-control'),'no-store');assert.equal((await retired.json()).sucesso,false);ok('legacy maintenance route retired');
for(const [path,opts,status,label] of [
 ['/__http_contract_missing__',{},404,'unknown route'],
 ['/tarifas/consumo/medicoes',{method:'PUT'},405,'unsupported method'],
 ['/tarifas/consumo/medicoes',{method:'POST',headers:{'Content-Type':'application/json'},body:'{malformed'},400,'malformed JSON'],
 ['/tarifas/consumo/medicoes',{method:'POST',headers:{'Content-Type':'application/json; charset=iso-8859-1'},body:'{}'},415,'invalid charset']
]){
 const r=await get(path,opts);assert.equal(r.status,status,label);assert.match(r.headers.get('content-type'),/application\/json/);const e=await r.json();assert.equal(e.sucesso,false);assert.equal(typeof e.erro,'string');if(status===405)assert.match(r.headers.get('allow'),/POST/);ok('HTTP JSON '+label);
}
const option=await get('/tarifas/consumo/medicoes',{method:'OPTIONS'});assert.equal(option.status,204);assert.match(option.headers.get('allow'),/POST/);ok('HTTP OPTIONS Allow');
// Non-destructive production checks; exhaustion/slow clients are tested locally only.
const publicHeaders=await get('/distribuidoras/status',{headers:{Origin:'https://integration.example'}});
assert.equal(publicHeaders.status,200);assert.equal(publicHeaders.headers.get('access-control-allow-origin'),'*');
assert.equal(publicHeaders.headers.get('access-control-allow-credentials'),null);
assert.equal(publicHeaders.headers.get('x-powered-by'),null);
assert.equal(publicHeaders.headers.get('x-content-type-options'),'nosniff');assert.equal(publicHeaders.headers.get('x-frame-options'),'DENY');await publicHeaders.text();ok('REST public CORS and defensive headers');
const preflight=await get('/tarifas/consumo/medicoes',{method:'OPTIONS',headers:{Origin:'https://integration.example','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}});
assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),'*');
assert.match(preflight.headers.get('access-control-allow-methods'),/POST/);assert.equal(preflight.headers.get('access-control-allow-headers'),'Content-Type');ok('REST CORS preflight');
const foreignMcp=await get('/mcp',{method:'POST',headers:{Origin:'https://integration.example','Content-Type':'application/json'},body:'{}'});
assert.equal(foreignMcp.status,403);assert.equal(foreignMcp.headers.get('access-control-allow-origin'),null);assert.equal((await foreignMcp.json()).jsonrpc,'2.0');ok('MCP cross-origin isolation');
const api=await SwaggerParser.validate(structuredClone(spec));
const ajv=new Ajv({strict:false});addFormats(ajv);
const convert=s=>JSON.parse(JSON.stringify(s),(k,v)=>{if(v&&typeof v==='object'&&!Array.isArray(v)){if(v.exclusiveMinimum===true){v.exclusiveMinimum=v.minimum;delete v.minimum;}else if(v.exclusiveMinimum===false)delete v.exclusiveMinimum;}return v;});
for(const [path,ops] of Object.entries(api.paths))for(const [method,op] of Object.entries(ops)){
 const p=path.replace(/\{([^}]+)\}/g,(_,name)=>encodeURIComponent(op.parameters.find(x=>x.name===name).example));
 const q=new URLSearchParams((op.parameters??[]).filter(v=>v.in==='query').map(v=>[v.name,v.example]));
 const body=op.requestBody?.content?.['application/json']?.example;
 const r=await get(p+(q.size?'?'+q:''),{method:method.toUpperCase(),...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 assert.equal(r.status,200,op.operationId);
 if(method==='post')assert.equal(r.headers.get('cache-control'),'no-store',op.operationId);
 const m=op.responses['200'].content;
 const val=m['application/json']?await r.json():await r.text();
 const validate=ajv.compile(convert((m['application/json']??m['text/plain']).schema));
 assert.ok(validate(val),op.operationId+' '+JSON.stringify(validate.errors));
 if(op.operationId==='getStatus')assert.equal(val.dados.versao,metadata.version);
 if(op.operationId==='getSourceUrl')assert.deepEqual(val,m['application/json'].example);
 if(op.operationId==='compareDistributors')assert.deepEqual(val.dados.map(x=>x.te_tusd),[0.74336,0.66061]);
 if(op.operationId==='simulateWhiteTariff')assert.equal(val.valores_estimados.branca,216.95);
 if(op.operationId==='estimateEquipmentConsumption'){assert.equal(val.dados.consumo_kwh,288);assert.equal(val.dados.valor_estimado,214.09);}
 if(op.operationId==='projectMonthlyConsumption'){assert.equal(val.dados.dias_observados,10);assert.equal(val.dados.dias_restantes,21);assert.equal(val.dados.consumo_projetado_kwh,310);assert.equal(val.dados.valor_estimado,230.44);}
 if(op.operationId==='estimateDetailedResidential'){assert.equal(val.dados.valor_te,117.19);assert.equal(val.dados.valor_tusd,105.82);assert.equal(val.dados.valor_bandeira,23.63);assert.equal(val.dados.valor_estimado,246.64);assert.equal(val.dados.bandeira.patamar,2);assert.equal(val.fonte_bandeira.origem,'acionamento_aneel');}
 if(['simulateEnergySavings','simulateEnergyPayback'].includes(op.operationId)){assert.equal(val.dados.economia_mensal,88.79);assert.equal(val.dados.economia_anual,1065.48);if(op.operationId==='simulateEnergyPayback')assert.equal(val.dados.retorno.meses,6.76);}
 if(op.operationId==='estimateEquipmentProfile'){assert.equal(val.dados.consumo_mensal_kwh,298.5);assert.equal(val.dados.custo_mensal,245.41);assert.equal(val.dados.custo_anual,2944.87);assert.equal(val.dados.maior_consumidor_id,'ar');}
 if(op.operationId==='analyzeEnergyMeasurements'){assert.equal(val.dados.consumo_kwh,9);assert.equal(val.dados.custo_estimado,7.4);assert.equal(val.dados.referencias[0].tarifa_total_kwh,.82213);assert.equal(r.headers.get('cache-control'),'no-store');}
 if(op.operationId==='batchTariffLookup')assert.equal(val.lote_completo,true);
 ok(op.operationId);
}
for(const p of ['/docs','/docs/init.js','/docs/theme.css','/docs/assets/swagger-ui.css','/docs/assets/swagger-ui-bundle.js']){
 const r=await get(p);assert.equal(r.status,200);assert.equal(r.headers.get('x-content-type-options'),'nosniff');assert.match(r.headers.get('content-security-policy'),/connect-src 'self'/);assert.ok((await r.arrayBuffer()).byteLength>100);ok(p);
}
assert.equal((await get('/docs/assets/oauth2-redirect.html')).status,404);ok('unexposed OAuth asset');
assert.equal((await get('/tarifas/historico?cnpj=x&data=2025-01-01')).status,400);ok('REST validation');
const newPath='/tarifas/consumo/equipamento?cnpj=07522669000192&data=2025-01-01&potencia_w=1200&horas_por_dia=8&dias=30';
for(const [suffix,label] of [['&dias=31','duplicate days'],['&unidade=R%24%2FkW','unsupported unit']]){const response=await get(newPath+suffix);assert.equal(response.status,400);assert.equal((await response.json()).sucesso,false);ok('equipment rejects '+label);}
const missing=await get(newPath.replace('07522669000192','00000000000000'));assert.equal(missing.status,200);const m=await missing.json();assert.equal(m.dados.consumo_kwh,288);assert.equal(m.dados.valor_estimado,null);assert.equal(m.estimativa_completa,false);ok('equipment missing tariff remains null');
const projectionPath='/tarifas/consumo/projecao?cnpj=07522669000192&data=2025-01-01&inicio_ciclo=2025-01-01&fim_ciclo=2025-01-31&fim_observacao=2025-01-10&consumo_kwh=100';
for(const [path,label] of [[projectionPath+'&consumo_kwh=1','duplicate consumption'],[projectionPath.replace('fim_observacao=2025-01-10','fim_observacao=2025-02-01'),'observation outside cycle']]){
 const response=await get(path);assert.equal(response.status,400);assert.equal((await response.json()).sucesso,false);ok('projection rejects '+label);
}
const noRate=await get(projectionPath.replace('07522669000192','00000000000000'));assert.equal(noRate.status,200);const projected=await noRate.json();assert.equal(projected.dados.consumo_projetado_kwh,310);assert.equal(projected.dados.valor_estimado,null);assert.equal(projected.estimativa_completa,false);ok('projection missing tariff remains null');
const complete=await get(projectionPath.replace('fim_observacao=2025-01-10','fim_observacao=2025-01-31'));assert.equal(complete.status,200);const completed=await complete.json();assert.equal(completed.dados.consumo_projetado_kwh,100);assert.equal(completed.dados.dias_restantes,0);ok('projection complete cycle');
const detailPath='/tarifas/consumo/residencial?cnpj=07522669000192&data=2025-08-01&consumo_kwh=300&bandeira_aplicavel=true';
for(const [path,label] of [[detailPath+'&consumo_kwh=1','duplicate consumption'],[detailPath.replace('bandeira_aplicavel=true','bandeira_aplicavel=false'),'unconfirmed flag applicability'],[detailPath.replace('data=2025-08-01','data=2025-02-30'),'invalid date']]){
 const response=await get(path);assert.equal(response.status,400);assert.equal((await response.json()).sucesso,false);ok('detailed rejects '+label);
}
const partial=await get(detailPath.replace('07522669000192','00000000000000'));assert.equal(partial.status,200);const detail=await partial.json();assert.equal(detail.estimativa_completa,false);assert.equal(detail.dados.valor_te,null);assert.equal(detail.dados.valor_bandeira,23.63);assert.equal(detail.dados.valor_estimado,null);const detailSchema=api.paths['/tarifas/consumo/residencial'].get.responses['200'].content['application/json'].schema;assert.ok(ajv.compile(convert(detailSchema))(detail));ok('detailed missing tariff remains null and schema valid');
const green=await get(detailPath.replace('data=2025-08-01','data=2025-01-01'));assert.equal(green.status,200);const greenDetail=await green.json();assert.equal(greenDetail.dados.valor_bandeira,0);assert.equal(greenDetail.dados.valor_estimado,223.01);ok('detailed verified green flag');
const profileBody=spec.paths['/tarifas/consumo/equipamentos'].post.requestBody.content['application/json'].example;
const profilePost=body=>get('/tarifas/consumo/equipamentos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const missingProfile=await profilePost({...profileBody,cnpj:'00000000000000'});assert.equal(missingProfile.status,200);const mp=await missingProfile.json();assert.equal(mp.estimativa_completa,false);assert.equal(mp.dados.custo_mensal,null);assert.equal(mp.dados.consumo_mensal_kwh,298.5);ok('profile missing tariff retains usage');
const duplicateProfile=await profilePost({...profileBody,equipamentos:[profileBody.equipamentos[0],profileBody.equipamentos[0]]});assert.equal(duplicateProfile.status,400);ok('profile rejects duplicate IDs');
const zeroProfile=await profilePost({...profileBody,equipamentos:profileBody.equipamentos.map(e=>({...e,potencia_w:'0'}))});assert.equal(zeroProfile.status,200);const zp=await zeroProfile.json();assert.equal(zp.dados.custo_mensal,0);assert.equal(zp.dados.maior_consumidor_id,null);ok('profile zero consumption');
const meterBody=spec.paths['/tarifas/consumo/medicoes'].post.requestBody.content['application/json'].example;
const meterPost=body=>get('/tarifas/consumo/medicoes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const missingMeter=await meterPost({...meterBody,cnpj:'00000000000000'});assert.equal(missingMeter.status,200);const mm=await missingMeter.json();assert.equal(mm.estimativa_completa,false);assert.equal(mm.dados.custo_estimado,null);assert.equal(mm.dados.consumo_kwh,9);ok('measurements missing tariff retains readings');
const overlap=await meterPost({...meterBody,medicoes:[meterBody.medicoes[0],meterBody.medicoes[0]]});assert.equal(overlap.status,400);ok('measurements reject overlap');
const cross=await meterPost({...meterBody,medicoes:[{...meterBody.medicoes[0],inicio:'2025-08-01T23:00:00-03:00',fim:'2025-08-02T01:00:00-03:00'}]});assert.equal(cross.status,400);ok('measurements reject cross-midnight');
const client=new Client({name:'release-regression',version:'1.0.0'});
try{
 await client.connect(new StreamableHTTPClientTransport(new URL(root+'/mcp')));
 assert.deepEqual(client.getServerVersion(),{name:'tarifas-energia-api',version:metadata.version});ok('MCP server release version');
 const {tools}=await client.listTools();
 const cnpj='07522669000192',other='02341470000144';
 const dims={classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh'};
 const data='2025-01-01';
 const cases=[
  ['search_current_tariffs',{uf:'DF',subgrupo:'B1',limite:1},v=>assert.ok(v.dados.length)],
  ['get_historical_tariffs',{cnpj,data,...dims},v=>assert.equal(v.dados[0].te,0.39062)],
  ['get_tariff_evolution',{cnpj,data_inicio:'2024-10-22',data_fim:'2025-10-21',...dims},v=>assert.equal(v.dados[0].te,0.39062)],
  ['compare_distributors',{cnpjs:[cnpj,other],data,...dims},v=>assert.deepEqual(v.dados.map(x=>x.te_tusd),[0.74336,0.66061])],
  ['simulate_white_tariff',{cnpj,data,classe:dims.classe,subclasse:dims.subclasse,subgrupo:'B1',ponta_kwh:'30',intermediario_kwh:'30',fora_ponta_kwh:'240'},v=>assert.equal(v.valores_estimados.branca,216.95)],
  ['simulate_energy_savings',{cnpj,data,dias:30,bandeira_aplicavel:false,atual:{potencia_w:'1500',horas_por_dia:'6'},proposto:{potencia_w:'900',horas_por_dia:'6'},investimento_reais:'600'},v=>{assert.equal(v.dados.economia_mensal,80.28);assert.equal(v.dados.retorno.meses,7.47);}],
  ['estimate_equipment_profile',{cnpj,data,bandeira_aplicavel:false,equipamentos:[{id:'ar',nome:'AC',quantidade:2,potencia_w:'900',horas_por_dia:'4',dias:30}]},v=>{assert.equal(v.dados.consumo_mensal_kwh,216);assert.equal(v.dados.custo_mensal,160.57);}],
  ['analyze_energy_measurements',{cnpj,bandeira_aplicavel:false,medicoes:[{dispositivo:'meter-1',inicio:'2025-01-01T08:00:00-03:00',fim:'2025-01-01T09:00:00-03:00',consumo_wh:1000}]},v=>{assert.equal(v.dados.consumo_kwh,1);assert.equal(v.dados.custo_estimado,.74);}],
  ['batch_tariff_lookup',{consultas:[{id:'a',cnpj,data,...dims}]},v=>assert.equal(v.lote_completo,true)]
 ];
 assert.deepEqual(tools.map(t=>t.name).sort(),cases.map(c=>c[0]).sort());ok('MCP list tools regression');
 for(const [name,args,validate] of cases){const result=await client.callTool({name,arguments:args});assert.notEqual(result.isError,true,name);assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);validate(result.structuredContent);ok('MCP '+name);}
}finally{await client.close();}
console.log('TOTAL',count);
