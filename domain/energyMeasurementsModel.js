import {parseEquipmentQuery} from './equipmentConsumptionModel.js';
import {resolveEnergyReference,round,energyCents,money} from './energySavingsModel.js';
import {equipmentProfileId} from './equipmentProfileModel.js';
import {saoPauloDate} from './tariffModel.js';

export const measurementZones=['America/Sao_Paulo','America/Manaus','America/Rio_Branco','America/Noronha','America/Belem','America/Fortaleza','America/Recife','America/Bahia','America/Maceio','America/Cuiaba','America/Campo_Grande','America/Porto_Velho','America/Boa_Vista','America/Santarem','America/Araguaina','America/Eirunepe'];
export const timestampPattern=/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/;
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const limit=1000000000; // 1,000,000 kWh per request; integer Wh.
function instant(value){
  const match=typeof value==='string'&&timestampPattern.exec(value);
  if(!match||match[0]!==value)throw new Error('Informe timestamp ISO 8601 com segundos e fuso explícito.');
  const [,day,h,m,s,fraction='',offset]=match;
  const canonical=day+'T'+h+':'+m+':'+s+'.'+fraction.padEnd(3,'0')+'Z';
  const utc=Date.parse(canonical);
  if(!Number.isFinite(utc)||new Date(utc).toISOString()!==canonical||offset==='-00:00'||
    offset!=='Z'&&(Number(offset.slice(1,3))>14||Number(offset.slice(4))>59||offset.slice(1,3)==='14'&&offset.slice(4)!=='00'))
    throw new Error('Timestamp ou fuso inválido.');
  const ms=Date.parse(value);
  if(!Number.isFinite(ms))throw new Error('Timestamp inválido.');
  return ms;
}
function calendar(zone){
  const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
  return ms=>{const p=Object.fromEntries(fmt.formatToParts(ms).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
}
export function parseEnergyMeasurements(body,today=saoPauloDate(),now=Date.now()){
  const keys=['cnpj','bandeira_aplicavel','medicoes'];
  if(body&&Object.hasOwn(body,'fuso_horario'))keys.push('fuso_horario');
  if(!exact(body,keys))throw new Error('Informe somente cnpj, bandeira_aplicavel, medicoes e fuso_horario opcional.');
  if(typeof body.bandeira_aplicavel!=='boolean')throw new Error('Informe bandeira_aplicavel como booleano.');
  const zone=Object.hasOwn(body,'fuso_horario')?body.fuso_horario:'America/Sao_Paulo';
  if(!measurementZones.includes(zone))throw new Error('Informe um fuso horário brasileiro IANA suportado.');
  if(!Array.isArray(body.medicoes)||body.medicoes.length<1||body.medicoes.length>50)throw new Error('Informe de 1 a 50 medições.');
  const localDate=calendar(zone),lookups=new Map(),groups=new Map();let total=0;
  const items=body.medicoes.map(item=>{
    if(!exact(item,['dispositivo','inicio','fim','consumo_wh']))throw new Error('Cada medição requer dispositivo, inicio, fim e consumo_wh.');
    if(typeof item.dispositivo!=='string'||!equipmentProfileId.test(item.dispositivo)||/\s/.test(item.dispositivo))throw new Error('Identificador de dispositivo inválido.');
    if(!Number.isSafeInteger(item.consumo_wh)||item.consumo_wh<0||item.consumo_wh>limit)throw new Error('Informe consumo_wh inteiro de 0 a 1000000000.');
    const start=instant(item.inicio),end=instant(item.fim);
    if(end<=start||end>now)throw new Error('Intervalo invertido, vazio ou futuro.');
    // Half-open [start,end). End at local midnight belongs only to the previous day.
    const date=localDate(start);
    if(date!==localDate(end-1))throw new Error('Intervalo cruza a meia-noite local; envie subintervalos medidos separadamente.');
    if(!lookups.has(date)){
      if(lookups.size>=31)throw new Error('Máximo de 31 datas distintas por requisição.');
      lookups.set(date,parseEquipmentQuery({cnpj:body.cnpj,data:date,potencia_w:'0',horas_por_dia:'0',dias:'1'},today).lookup);
    }
    total+=item.consumo_wh;
    if(total>limit)throw new Error('Consumo total excede 1000000000 Wh.');
    const parsed={dispositivo:item.dispositivo,start,end,date,wh:item.consumo_wh};
    if(!groups.has(item.dispositivo))groups.set(item.dispositivo,[]);
    groups.get(item.dispositivo).push(parsed);
    return parsed;
  });
  for(const list of groups.values()){
    list.sort((a,b)=>a.start-b.start||a.end-b.end);
    for(let i=1;i<list.length;i++)if(list[i].start<list[i-1].end)throw new Error('Medições duplicadas ou sobrepostas no mesmo dispositivo.');
  }
  return {items,lookups,groups,total,zone,cnpj:lookups.values().next().value.cnpj,includeFlag:body.bandeira_aplicavel};
}
const methodology='B1 residencial convencional: consumo medido informado em Wh / 1000; custo = kWh × (TE + TUSD + bandeira quando solicitada). Intervalos [início,fim) de uma única data no fuso declarado; sem rateio, extrapolação, preenchimento de lacunas ou deduplicação entre medidores diferentes. Use medidores independentes, não some medidor geral e submetidores. Custos arredondados aos centavos separadamente; totais monetários nulos se alguma referência necessária não estiver disponível. Sem tributos, disponibilidade, iluminação pública e demais cobranças; não é fatura.';
export function analyzeEnergyMeasurements(snapshot,options,source,history,announcements,today=saoPauloDate()){
  const refs=new Map();
  for(const [date,lookup] of [...options.lookups].sort(([a],[b])=>a.localeCompare(b))){
    const ref=resolveEnergyReference(snapshot,lookup,options.includeFlag,source,history,announcements,today);
    if(!ref)return null;
    refs.set(date,ref);
  }
  // 1 Wh = 10^6 nano-kWh, same fixed-point cost engine as equipment profiles.
  const evaluate=item=>{const ref=refs.get(item.date);return ref.complete?BigInt(item.wh)*1000000n*ref.rate:null;};
  const sum=list=>list.some(v=>v===null)?null:list.reduce((a,b)=>a+b,0n);
  const values=options.items.map(evaluate),total=sum(values);
  const price=n=>n===null?null:money(n);
  const adjustment=(n,list)=>n===null?null:Number(energyCents(n)-list.reduce((a,b)=>a+energyCents(b),0n))/100;
  const devices=[...options.groups].map(([id,items])=>{
    const raw=items.map(evaluate),value=sum(raw),wh=items.reduce((a,b)=>a+b.wh,0);
    return {id,wh,value,raw,output:{dispositivo:id,medicoes:items.length,medicoes_precificadas:raw.filter(x=>x!==null).length,consumo_wh:wh,consumo_kwh:wh/1000,participacao_percentual:options.total===0?null:Number(round(BigInt(wh)*10000n,BigInt(options.total)))/100,custo_estimado:price(value),ajuste_arredondamento:adjustment(value,raw)}};
  }).sort((a,b)=>b.wh-a.wh||a.id.localeCompare(b.id,'en'));
  return {sucesso:true,estimativa_completa:total!==null,dados:{
    cnpj:options.cnpj,fuso_horario:options.zone,bandeira_aplicavel:options.includeFlag,moeda:'BRL',
    consumo_wh:options.total,consumo_kwh:options.total/1000,custo_estimado:price(total),
    medicoes_precificadas:values.filter(x=>x!==null).length,
    ajuste_arredondamento_medicoes:adjustment(total,values),ajuste_arredondamento_dispositivos:adjustment(total,devices.map(d=>d.value)),
    dispositivos:devices.map(d=>d.output),
    medicoes:options.items.map((m,i)=>({dispositivo:m.dispositivo,inicio:new Date(m.start).toISOString(),fim:new Date(m.end).toISOString(),data_referencia:m.date,consumo_wh:m.wh,consumo_kwh:m.wh/1000,custo_estimado:price(values[i])})),
    referencias:[...refs.values()].map(r=>({...r.dados,estimativa_completa:r.complete,fonte:r.fonte,fonte_bandeira:r.fonte_bandeira}))},metodologia:methodology};
}
