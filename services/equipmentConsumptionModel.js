import {parseHistoricalQuery,queryHistoricalTariffs} from './historicalTariffModel.js';
import {saoPauloDate} from './tariffModel.js';

const fields=['cnpj','data','potencia_w','horas_por_dia','dias'];
const dimensions={classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh'};
const methodology='Potência média (W) × horas por dia × dias / 1000; custo = kWh × (TE + TUSD) na data de referência. Sem bandeiras, tributos, demais cobranças ou variação tarifária durante o período.';

function milli(value,key,max){
  if(typeof value!=='string'||!/^\d{1,6}(?:\.\d{1,3})?$/.test(value)||Number(value)>max)
    throw new Error('Informe '+key+' entre 0 e '+max+', com até três casas decimais.');
  const [whole,fraction='']=value.split('.');
  return BigInt(whole)*1000n+BigInt(fraction.padEnd(3,'0'));
}

export function parseEquipmentQuery(query,today=saoPauloDate()){
  if(Object.keys(query).some(key=>!fields.includes(key)))throw new Error('Parâmetro não suportado na estimativa.');
  for(const key of fields)if(!Object.hasOwn(query,key))throw new Error('Informe '+key+'.');
  const power=milli(query.potencia_w,'potencia_w',100000);
  const hours=milli(query.horas_por_dia,'horas_por_dia',24);
  if(typeof query.dias!=='string'||!/^\d{1,2}$/.test(query.dias)||Number(query.dias)<1||Number(query.dias)>31)
    throw new Error('Informe dias entre 1 e 31, como inteiro.');
  const lookup=parseHistoricalQuery({cnpj:query.cnpj,data:query.data,...dimensions,limite:'1'},today);
  return {power,hours,days:Number(query.dias),lookup};
}

const rateUnits=value=>BigInt(value.toFixed(8).replace('.',''));
const centDivisor=1000000000000000n; // 10^9 kWh * 10^8 rate / 100 cents
const toCents=n=>n<0n?-((-n+centDivisor/2n)/centDivisor):(n+centDivisor/2n)/centDivisor;

export function estimateEquipmentConsumption(snapshot,options,source,today=saoPauloDate()){
  const result=queryHistoricalTariffs(snapshot,options.lookup,source,today);
  if(!result)return null;
  const nanoKwh=options.power*options.hours*BigInt(options.days);
  const count=result.paginacao.total;
  const tariff=count===1?result.dados[0]:null;
  const rate=tariff?rateUnits(tariff.te)+rateUnits(tariff.tusd):null;
  return {sucesso:true,estimativa_completa:tariff!==null,
    dados:{cnpj:options.lookup.cnpj,potencia_w:Number(options.power)/1000,horas_por_dia:Number(options.hours)/1000,dias:options.days,
      consumo_kwh:Number(nanoKwh)/1e9,situacao:count>1?'multiplos_registros':result.situacao,registros_correspondentes:count,
      tarifa:tariff,te_tusd:rate===null?null:Number(rate)/1e8,valor_estimado:rate===null?null:Number(toCents(nanoKwh*rate))/100,moeda:'BRL'},
    metodologia:methodology,fonte:result.fonte};
}
