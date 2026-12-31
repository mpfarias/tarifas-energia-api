import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import metadata from '../package.json' with { type: 'json' };
import * as z from 'zod/v4';
import {getAdvancedSnapshot,getHistoricalSnapshot} from '../services/advancedTariffService.js';
import {SOURCE} from '../domain/aneelSource.js';
import {parseAdvancedQuery,queryAdvancedTariffs} from '../domain/advancedTariffModel.js';
import {parseHistoricalQuery,queryHistoricalTariffs} from '../domain/historicalTariffModel.js';
import {parseEvolutionQuery,queryTariffEvolution} from '../domain/tariffEvolutionModel.js';
import {parseComparisonQuery,queryTariffComparison} from '../domain/tariffComparisonModel.js';
import {parseWhiteTariffQuery,simulateWhiteTariff} from '../domain/whiteTariffModel.js';
import {parseTariffBatch,queryTariffBatch} from '../domain/tariffBatchModel.js';
import {saoPauloDate} from '../domain/tariffModel.js';

import flags,{announcedFlags} from '../data/bandeiras.js';
import {parseEnergySavings,simulateEnergySavings} from '../domain/energySavingsModel.js';

import {parseEquipmentProfile,estimateEquipmentProfile,equipmentProfileId} from '../domain/equipmentProfileModel.js';
import {parseEnergyMeasurements,analyzeEnergyMeasurements,measurementZones,timestampPattern} from '../domain/energyMeasurementsModel.js';
const text=z.string().min(1).max(120);
const cnpj=z.string().regex(/^(?:\d{14}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})$/).describe('Exact distributor CNPJ; preserve leading zeros.');
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Non-future validity date, YYYY-MM-DD, Brasília.');
const unit=z.enum(['R$/kWh','R$/kW']);
const dimensions={classe:text,subclasse:text,subgrupo:text,modalidade:text,posto:text,unidade:unit};
const optionalDimensions=Object.fromEntries(Object.entries(dimensions).map(([k,v])=>[k,v.optional()]));
const page={pagina:z.number().int().min(1).max(10000).optional(),limite:z.number().int().min(1).max(20).optional()};
const kwh=z.string().regex(/^\d{1,7}(?:\.\d{1,3})?$/).describe('Decimal string, 0–1000000 kWh, up to three decimal places with a dot.');
const paged=({pagina=1,limite=20,...rest})=>({...rest,pagina:String(pagina),limite:String(limite)});
const readOnly={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
const error=message=>({isError:true,content:[{type:'text',text:message}]});
const jsonResult=(snapshot,result)=>{
  if(!result)return error('Tariff snapshot temporarily unavailable or expired; retry after 60 seconds. Do not infer a rate.');
  const data={...result,origem_cache:snapshot.source??'aneel-csv'};
  const serialized=JSON.stringify(data);
  if(Buffer.byteLength(serialized)>128*1024)return error('Result exceeds MCP response limit; narrow the date interval or page size.');
  return {structuredContent:data,content:[{type:'text',text:serialized}]};
};

export function createTariffMcpServer({getAdvanced=getAdvancedSnapshot,getHistory=getHistoricalSnapshot,getFlags=()=>({history:flags,announcements:announcedFlags})}={}){
  const server=new McpServer({name:'tarifas-energia-api',version:metadata.version},{capabilities:{tools:{}}});
  function register(name,description,schema,parse,run,getSnapshot){
    server.registerTool(name,{description,inputSchema:z.strictObject(schema),annotations:readOnly},args=>{
      const today=saoPauloDate();
      let options;
      try{options=parse(args,today);}
      catch(e){return error(e.message);}
      const snapshot=getSnapshot();
      return jsonResult(snapshot,run(snapshot,options,today));
    });
  }
  register('search_current_tariffs','Search current official application TE/TUSD rates. Optional filters; max 20 records per page. Not final bill prices.',
    {...optionalDimensions,uf:z.string().regex(/^[A-Za-z]{2}$/).optional(),distribuidora:text.optional(),...page},
    args=>parseAdvancedQuery(paged(args)),(s,o,t)=>queryAdvancedTariffs(s,o,t),getAdvanced);
  register('get_historical_tariffs','Get official application tariffs for one CNPJ and validity date. Preserve original category, unit, resolution and validity; optional exact filters.',
    {cnpj,data:date,...optionalDimensions,...page},
    (args,t)=>parseHistoricalQuery(paged(args),t),(s,o,t)=>queryHistoricalTariffs(s,o,SOURCE,t),getHistory);
  register('get_tariff_evolution','Read chronological tariff intervals for an exact category and date range, including gaps and competing records. No inferred prices.',
    {cnpj,data_inicio:date,data_fim:date,...dimensions,...page},
    (args,t)=>parseEvolutionQuery(paged(args),t),(s,o,t)=>queryTariffEvolution(s,o,SOURCE,t),getHistory);
  register('compare_distributors','Compare exact homogeneous TE/TUSD rates for 2–10 CNPJs on the same date; missing or ambiguous rates remain null.',
    {cnpjs:z.array(cnpj).min(2).max(10),data:date,...dimensions},
    ({cnpjs,...rest},t)=>parseComparisonQuery({...rest,cnpjs:cnpjs.join(',')},t),(s,o,t)=>queryTariffComparison(s,o,SOURCE,t),getHistory);
  register('simulate_white_tariff','Compare white and conventional regulated components only, using explicit kWh per time-of-use period. No taxes, flags, final bill or eligibility inference.',
    {cnpj,data:date,classe:text,subclasse:text,subgrupo:z.enum(['B1','B2','B3']),ponta_kwh:kwh,intermediario_kwh:kwh,fora_ponta_kwh:kwh},
    (args,t)=>parseWhiteTariffQuery(args,t),(s,o,t)=>simulateWhiteTariff(s,o,SOURCE,t),getHistory);
  register('batch_tariff_lookup','Read 1–20 exact tariff lookups in a single snapshot. Use non-sensitive correlation IDs; no telemetry, device control or state changes.',
    {consultas:z.array(z.strictObject({id:z.string().regex(/^[A-Za-z0-9._:-]{1,64}$/),cnpj,data:date,...dimensions})).min(1).max(20)},
    (args,t)=>parseTariffBatch(args,t),(s,o,t)=>queryTariffBatch(s,o,SOURCE,t),getHistory);
  const scenario=z.strictObject({potencia_w:z.string().regex(/^\d{1,6}(?:\.\d{1,3})?$/),horas_por_dia:z.string().regex(/^\d{1,6}(?:\.\d{1,3})?$/)});
  register('simulate_energy_savings','Compare two equipment usage scenarios with one B1 tariff, optional simple payback, and explicit flag inclusion. Annual estimate repeats the period 12 times; not a bill or forecast.',
    {cnpj,data:date,dias:z.number().int().min(1).max(31),bandeira_aplicavel:z.boolean(),atual:scenario,proposto:scenario,investimento_reais:z.string().regex(/^\d{1,8}(?:\.\d{1,2})?$/).optional()},
    (args,t)=>parseEnergySavings(args,t),(s,o,t)=>{const {history,announcements}=getFlags();return simulateEnergySavings(s,o,SOURCE,history,announcements,t);},getHistory);
  register('estimate_equipment_profile','Rank 1–50 equipment groups by estimated monthly consumption with one conventional B1 tariff; annual projection assumes 12 identical months. Optional flag inclusion; not a final bill or forecast. Use non-sensitive IDs and names.',
    {cnpj,data:date,bandeira_aplicavel:z.boolean(),equipamentos:z.array(z.strictObject({...scenario.shape,id:z.string().regex(equipmentProfileId),nome:z.string().min(1).max(80),quantidade:z.number().int().min(1).max(1000),dias:z.number().int().min(1).max(31)})).min(1).max(50)},
    (args,t)=>parseEquipmentProfile(args,t),(s,o,t)=>{const {history,announcements}=getFlags();return estimateEquipmentProfile(s,o,SOURCE,history,announcements,t);},getHistory);
  register('analyze_energy_measurements','Analyze up to 50 independent metered Wh intervals by local date, device and official residential B1 reference. No overlap, cross-midnight proration, telemetry storage or bill prediction. Do not combine master and submeters.',
    {cnpj,bandeira_aplicavel:z.boolean(),fuso_horario:z.enum(measurementZones).optional(),medicoes:z.array(z.strictObject({dispositivo:z.string().regex(equipmentProfileId),inicio:z.string().regex(timestampPattern),fim:z.string().regex(timestampPattern),consumo_wh:z.number().int().min(0).max(1000000000)})).min(1).max(50)},
    (args,t)=>parseEnergyMeasurements(args,t),(s,o,t)=>{const {history,announcements}=getFlags();return analyzeEnergyMeasurements(s,o,SOURCE,history,announcements,t);},getHistory);
  return server;
}
