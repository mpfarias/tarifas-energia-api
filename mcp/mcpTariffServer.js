import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import metadata from '../package.json' with { type: 'json' };
import * as z from 'zod/v4';
import {createTariffOperations} from '../services/tariffOperations.js';
import {equipmentProfileId} from '../domain/equipmentProfileModel.js';
import {measurementZones,timestampPattern} from '../domain/energyMeasurementsModel.js';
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
const jsonResult=outcome=>{
  if(outcome.kind==='invalid')return error(outcome.message);
  if(outcome.kind==='unavailable')return error('Tariff snapshot temporarily unavailable or expired; retry after 60 seconds. Do not infer a rate.');
  const data={...outcome.result,origem_cache:outcome.source};
  const serialized=JSON.stringify(data);
  if(Buffer.byteLength(serialized)>128*1024)return error('Result exceeds MCP response limit; narrow the date interval or page size.');
  return {structuredContent:data,content:[{type:'text',text:serialized}]};
};

export function createTariffMcpServer(dependencies={}){
  const server=new McpServer({name:'tarifas-energia-api',version:metadata.version},{capabilities:{tools:{}}});
  const operations=createTariffOperations(dependencies);
  function register(name,description,schema,operation,normalize=args=>args){
    server.registerTool(name,{description,inputSchema:z.strictObject(schema),annotations:readOnly},
      args=>jsonResult(operation(normalize(args))));
  }
  register('search_current_tariffs','Search current official application TE/TUSD rates. Optional filters; max 20 records per page. Not final bill prices.',
    {...optionalDimensions,uf:z.string().regex(/^[A-Za-z]{2}$/).optional(),distribuidora:text.optional(),...page},
    operations.filter,paged);
  register('get_historical_tariffs','Get official application tariffs for one CNPJ and validity date. Preserve original category, unit, resolution and validity; optional exact filters.',
    {cnpj,data:date,...optionalDimensions,...page},
    operations.history,paged);
  register('get_tariff_evolution','Read chronological tariff intervals for an exact category and date range, including gaps and competing records. No inferred prices.',
    {cnpj,data_inicio:date,data_fim:date,...dimensions,...page},
    operations.evolution,paged);
  register('compare_distributors','Compare exact homogeneous TE/TUSD rates for 2–10 CNPJs on the same date; missing or ambiguous rates remain null.',
    {cnpjs:z.array(cnpj).min(2).max(10),data:date,...dimensions},
    operations.comparison,({cnpjs,...rest})=>({...rest,cnpjs:cnpjs.join(',')}));
  register('simulate_white_tariff','Compare white and conventional regulated components only, using explicit kWh per time-of-use period. No taxes, flags, final bill or eligibility inference.',
    {cnpj,data:date,classe:text,subclasse:text,subgrupo:z.enum(['B1','B2','B3']),ponta_kwh:kwh,intermediario_kwh:kwh,fora_ponta_kwh:kwh},
    operations.whiteTariff);
  register('batch_tariff_lookup','Read 1–20 exact tariff lookups in a single snapshot. Use non-sensitive correlation IDs; no telemetry, device control or state changes.',
    {consultas:z.array(z.strictObject({id:z.string().regex(/^[A-Za-z0-9._:-]{1,64}$/),cnpj,data:date,...dimensions})).min(1).max(20)},
    operations.batch);
  const scenario=z.strictObject({potencia_w:z.string().regex(/^\d{1,6}(?:\.\d{1,3})?$/),horas_por_dia:z.string().regex(/^\d{1,6}(?:\.\d{1,3})?$/)});
  register('simulate_energy_savings','Compare two equipment usage scenarios with one B1 tariff, optional simple payback, and explicit flag inclusion. Annual estimate repeats the period 12 times; not a bill or forecast.',
    {cnpj,data:date,dias:z.number().int().min(1).max(31),bandeira_aplicavel:z.boolean(),atual:scenario,proposto:scenario,investimento_reais:z.string().regex(/^\d{1,8}(?:\.\d{1,2})?$/).optional()},
    operations.savings);
  register('estimate_equipment_profile','Rank 1–50 equipment groups by estimated monthly consumption with one conventional B1 tariff; annual projection assumes 12 identical months. Optional flag inclusion; not a final bill or forecast. Use non-sensitive IDs and names.',
    {cnpj,data:date,bandeira_aplicavel:z.boolean(),equipamentos:z.array(z.strictObject({...scenario.shape,id:z.string().regex(equipmentProfileId),nome:z.string().min(1).max(80),quantidade:z.number().int().min(1).max(1000),dias:z.number().int().min(1).max(31)})).min(1).max(50)},
    operations.equipmentProfile);
  register('analyze_energy_measurements','Analyze up to 50 independent metered Wh intervals by local date, device and official residential B1 reference. No overlap, cross-midnight proration, telemetry storage or bill prediction. Do not combine master and submeters.',
    {cnpj,bandeira_aplicavel:z.boolean(),fuso_horario:z.enum(measurementZones).optional(),medicoes:z.array(z.strictObject({dispositivo:z.string().regex(equipmentProfileId),inicio:z.string().regex(timestampPattern),fim:z.string().regex(timestampPattern),consumo_wh:z.number().int().min(0).max(1000000000)})).min(1).max(50)},
    operations.measurements);
  return server;
}
