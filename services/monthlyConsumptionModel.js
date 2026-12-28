import {parseHistoricalQuery,queryHistoricalTariffs} from './historicalTariffModel.js';
import {saoPauloDate} from './tariffModel.js';

const fields=['cnpj','data','inicio_ciclo','fim_ciclo','fim_observacao','consumo_kwh'];
const dimensions={classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh'};
const day=86400000;
const methodology='Média diária = consumo observado / dias observados; projeção = média diária × dias do ciclo (datas inclusivas). Custo = projeção × (TE + TUSD) na data de referência, sem arredondar resultados intermediários. Sem bandeiras, tributos, demais cobranças ou previsão de tarifas.';

function date(value,key){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||
    new Date(value).toISOString().slice(0,10)!==value)throw new Error('Informe '+key+' como data válida (AAAA-MM-DD).');
  return Date.parse(value);
}
function roundRatio(n,d){
  return n<0n?-roundRatio(-n,d):(2n*n+d)/(2n*d);
}
export function parseMonthlyConsumptionQuery(query,today=saoPauloDate()){
  if(Object.keys(query).some(key=>!fields.includes(key)))throw new Error('Parâmetro não suportado na projeção.');
  for(const key of fields)if(!Object.hasOwn(query,key))throw new Error('Informe '+key+'.');
  const start=date(query.inicio_ciclo,'inicio_ciclo'),end=date(query.fim_ciclo,'fim_ciclo'),observed=date(query.fim_observacao,'fim_observacao');
  const total=(end-start)/day+1,elapsed=(observed-start)/day+1;
  if(total<1||total>62||elapsed<1||elapsed>total||query.fim_observacao>today)
    throw new Error('Ciclo de 1 a 62 dias; fim da observação dentro do ciclo e não futuro.');
  const value=query.consumo_kwh;
  if(typeof value!=='string'||!/^\d{1,7}(?:\.\d{1,3})?$/.test(value)||Number(value)>1000000)
    throw new Error('Informe consumo_kwh entre 0 e 1000000, com até três casas decimais.');
  const [whole,fraction='']=value.split('.');
  const milli=BigInt(whole)*1000n+BigInt(fraction.padEnd(3,'0'));
  const lookup=parseHistoricalQuery({cnpj:query.cnpj,data:query.data,...dimensions,limite:'1'},today);
  return {lookup,start:query.inicio_ciclo,end:query.fim_ciclo,observed:query.fim_observacao,total,elapsed,milli};
}
export function projectMonthlyConsumption(snapshot,options,source,today=saoPauloDate()){
  const result=queryHistoricalTariffs(snapshot,options.lookup,source,today);
  if(!result)return null;
  const {milli,total,elapsed}=options;
  const n=milli*BigInt(total),d=BigInt(elapsed);
  const count=result.paginacao.total,tariff=count===1?result.dados[0]:null;
  const rate=tariff?BigInt(tariff.te.toFixed(8).replace('.',''))+BigInt(tariff.tusd.toFixed(8).replace('.','')):null;
  return {sucesso:true,estimativa_completa:tariff!==null,
    dados:{cnpj:options.lookup.cnpj,inicio_ciclo:options.start,fim_ciclo:options.end,fim_observacao:options.observed,
      dias_ciclo:total,dias_observados:elapsed,dias_restantes:total-elapsed,consumo_observado_kwh:Number(milli)/1000,
      media_diaria_kwh:Number(roundRatio(milli,d))/1000,consumo_projetado_kwh:Number(roundRatio(n,d))/1000,
      situacao:count>1?'multiplos_registros':result.situacao,registros_correspondentes:count,tarifa:tariff,
      te_tusd:rate===null?null:Number(rate)/1e8,valor_estimado:rate===null?null:Number(roundRatio(n*rate,d*1000000000n))/100,moeda:'BRL'},
    metodologia:methodology,fonte:result.fonte};
}
