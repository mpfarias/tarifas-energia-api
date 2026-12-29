import metadata from '../package.json' with { type: 'json' };
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import express from 'express';
import SwaggerParser from '@apidevtools/swagger-parser';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import {createDocsRouter} from '../routes/docs.routes.js';
import {parseAdvancedQuery} from '../services/advancedTariffService.js';
import {parseHistoricalQuery} from '../services/historicalTariffModel.js';
import {parseComparisonQuery} from '../services/tariffComparisonModel.js';
import {parseEvolutionQuery} from '../services/tariffEvolutionModel.js';
import {parseWhiteTariffQuery} from '../services/whiteTariffModel.js';
import {parseTariffBatch} from '../services/tariffBatchModel.js';
import {parseEquipmentQuery} from '../services/equipmentConsumptionModel.js';
import {parseMonthlyConsumptionQuery} from '../services/monthlyConsumptionModel.js';
import {parseDetailedResidentialQuery} from '../services/detailedResidentialModel.js';
import {parseIdentifier} from '../services/distributorIdentity.js';
import {parseEnergySavings} from '../services/energySavingsModel.js';
import {parseEquipmentProfile} from '../services/equipmentProfileModel.js';
import {parseEnergyMeasurements} from '../services/energyMeasurementsModel.js';
const jsonUrl=new URL('../docs/openapi.json',import.meta.url);
const spec=JSON.parse(await readFile(jsonUrl,'utf8'));
const today='2026-12-28';
test('release metadata agrees across package, lockfile and OpenAPI',async()=>{
 const lock=JSON.parse(await readFile(new URL('../package-lock.json',import.meta.url),'utf8'));
 assert.equal(lock.version,metadata.version);
 assert.equal(lock.packages[''].version,metadata.version);
 assert.equal(spec.info.version,metadata.version);
 assert.equal(spec.paths['/distribuidoras/status'].get.responses['200'].content['application/json'].example.dados.versao,metadata.version);
});
// OpenAPI 3.0 uses a boolean exclusiveMinimum; use JSON Schema numeric form for Ajv.
const convert=schema=>JSON.parse(JSON.stringify(schema),(k,v)=>{
 if(v&&typeof v==='object'&&!Array.isArray(v)){
   if(v.exclusiveMinimum===true){v.exclusiveMinimum=v.minimum;delete v.minimum;}
   else if(v.exclusiveMinimum===false)delete v.exclusiveMinimum;
 }
 return v;
});
const queryExamples=op=>Object.fromEntries((op.parameters??[]).filter(p=>p.in==='query').map(p=>[p.name,String(p.example)]));
test('OpenAPI v3 validates; response and request examples match their schemas',async()=>{
 const api=await SwaggerParser.validate(structuredClone(spec));
 const ajv=new Ajv({strict:false});addFormats(ajv);
 const verify=(schema,example,label)=>{
   const validate=ajv.compile(convert(schema));assert.ok(validate(example),label+': '+JSON.stringify(validate.errors));
 };
 const operations=Object.values(api.paths).flatMap(p=>Object.values(p));
 assert.equal(operations.length,28);
 assert.equal(new Set(operations.map(o=>o.operationId)).size,28);
 for(const op of operations){
   for(const p of op.parameters??[])verify(p.schema,p.example,op.operationId+' '+p.name);
   for(const media of Object.values(op.requestBody?.content??{}))verify(media.schema,media.example,op.operationId+' request');
   for(const r of Object.values(op.responses))for(const m of Object.values(r.content??{}))
     if(Object.hasOwn(m,'example'))verify(m.schema,m.example,op.operationId+' response');
 }
 assert.deepEqual(api.servers,[{url:'/',description:'Same origin / Mesma origem'}]);
 assert.equal(Object.hasOwn(api.paths,'/carregar-cache'),false);
 assert.equal(Object.hasOwn(api.paths,'/mcp'),false);
 assert.deepEqual(Object.keys(api.paths).filter(p=>api.paths[p].post).sort(),['/distribuidoras/projecao','/tarifas/consumo/equipamentos','/tarifas/consumo/medicoes','/tarifas/lote','/tarifas/simulacao/economia','/tarifas/simulacao/retorno']);
});
test('documented query and batch examples pass the real REST parsers without network',()=>{
 const pairs=[
 ['/tarifas/consumo/residencial',parseDetailedResidentialQuery],['/tarifas/consumo/projecao',parseMonthlyConsumptionQuery],['/tarifas/consumo/equipamento',parseEquipmentQuery],['/tarifas/filtro',parseAdvancedQuery],['/tarifas/historico',parseHistoricalQuery],['/tarifas/evolucao',parseEvolutionQuery],
 ['/tarifas/comparacao',parseComparisonQuery],['/tarifas/simulacao/branca',parseWhiteTariffQuery],['/identificadores/distribuidoras',parseIdentifier]
 ];
 for(const [p,parser] of pairs)assert.doesNotThrow(()=>parser(queryExamples(spec.paths[p].get),today),p);
 for(const [path,required] of [['/tarifas/simulacao/economia',false],['/tarifas/simulacao/retorno',true]])assert.doesNotThrow(()=>parseEnergySavings(spec.paths[path].post.requestBody.content['application/json'].example,today,required));
 assert.doesNotThrow(()=>parseEquipmentProfile(spec.paths['/tarifas/consumo/equipamentos'].post.requestBody.content['application/json'].example,today));
 assert.doesNotThrow(()=>parseEnergyMeasurements(spec.paths['/tarifas/consumo/medicoes'].post.requestBody.content['application/json'].example,today,Date.parse(today+'T12:00:00Z')));
 assert.equal(parseTariffBatch(spec.paths['/tarifas/lote'].post.requestBody.content['application/json'].example,today).length,2);
});
test('UI request interceptor allows all documented operations, blocks maintenance and cross-origin URLs',async()=>{
 const origin='https://test.example';let config;
 const bundle=options=>{config=options;};bundle.presets={apis:{}};
 vm.runInNewContext(await readFile(new URL('../docs/init.js',import.meta.url),'utf8'),{window:{location:{origin},SwaggerUIBundle:bundle},URL});
 assert.deepEqual(Array.from(config.supportedSubmitMethods),['get','post']);
 assert.equal(config.validatorUrl,null);assert.equal(config.queryConfigEnabled,false);
 for(const [p,ops] of Object.entries(spec.paths))for(const [method,op] of Object.entries(ops)){
   const destination=p.replace(/\{([^}]+)\}/g,(_,name)=>op.parameters.find(param=>param.name===name).example);
   assert.doesNotThrow(()=>config.requestInterceptor({url:origin+destination,method:method.toUpperCase()}),method+' '+destination);
 }
 for(const [url,method] of [[origin+'/carregar-cache','GET'],[origin+'/mcp','POST'],['https://other.example/openapi.json','GET'],[origin+'/tarifas/lote','DELETE'],[origin+'/docs/../carregar-cache','GET']]){
   assert.throws(()=>config.requestInterceptor({url,method}),/same-origin REST/);
 }
});
test('HTTP publishes local UI assets, OpenAPI JSON and restrictive headers only',async()=>{
 const app=express();app.use(createDocsRouter());const server=app.listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{
   const doc=await fetch(base+'/docs');assert.equal(doc.status,200);assert.match(doc.headers.get('content-security-policy'),/connect-src 'self'/);
   assert.match(doc.headers.get('content-type'),/text\/html/);const html=await doc.text();assert.match(html,/\/docs\/assets\/swagger-ui-bundle.js/);assert.doesNotMatch(html,/<script\s+src="https?:/);
   const r=await fetch(base+'/openapi.json');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/application\/json/);assert.deepEqual(await r.json(),spec);
   for(const p of ['/docs/init.js','/docs/theme.css','/docs/assets/swagger-ui.css','/docs/assets/swagger-ui-bundle.js']){
     const a=await fetch(base+p);assert.equal(a.status,200,p);assert.equal(a.headers.get('x-content-type-options'),'nosniff');assert.ok((await a.arrayBuffer()).byteLength>100);
   }
   assert.equal((await fetch(base+'/docs/assets/oauth2-redirect.html')).status,404);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
