import {parseHistoricalQuery,queryHistoricalTariffs} from './historicalTariffModel.js';
import {saoPauloDate} from './tariffModel.js';

const bands=[['ponta','Ponta'],['intermediario','Intermediário'],['fora_ponta','Fora ponta']];
const fields=['cnpj','data','classe','subclasse','subgrupo',...bands.map(([key])=>key+'_kwh')];
// Inputs are thousandths of kWh; official rate components have eight decimal places.
// Integer arithmetic keeps the cent rounding independent of floating-point summation.
function milliKwh(value,key){
  if(typeof value!=='string'||!/^\d{1,7}(?:\.\d{1,3})?$/.test(value)||Number(value)>1000000)
    throw new Error('Informe '+key+' entre 0 e 1000000 kWh, com até três casas decimais.');
  const [whole,fraction='']=value.split('.');
  return BigInt(whole)*1000n+BigInt(fraction.padEnd(3,'0'));
}
const rateUnits=value=>BigInt(value.toFixed(8).replace('.',''));
const rateSum=r=>rateUnits(r.te)+rateUnits(r.tusd);
const centDivisor=1000000000n; // 10^8 rate * 10^3 kWh / 100 cents
const toCents=value=>value<0n?-((-value+centDivisor/2n)/centDivisor):(value+centDivisor/2n)/centDivisor;
const reais=cents=>Number(cents)/100;

export function parseWhiteTariffQuery(query,today=saoPauloDate()){
  if(Object.keys(query).some(key=>!fields.includes(key)))
    throw new Error('Parâmetro não suportado na simulação.');
  for(const key of fields)if(!Object.hasOwn(query,key))throw new Error('Informe '+key+'.');
  const {cnpj,data,classe,subclasse,subgrupo}=query;
  const base={cnpj,data,classe,subclasse,subgrupo,unidade:'R$/kWh',limite:'1'};
  const conventional=parseHistoricalQuery({...base,modalidade:'Convencional',posto:'Não se aplica'},today);
  if(!['b1','b2','b3'].includes(conventional.filters.subgrupo))
    throw new Error('A simulação abrange somente registros dos subgrupos B1, B2 e B3.');
  const consumption=bands.map(([key,posto])=>({
    key,milli:milliKwh(query[key+'_kwh'],key+'_kwh'),
    options:parseHistoricalQuery({...base,modalidade:'Branca',posto},today)
  }));
  const total=consumption.reduce((n,r)=>n+r.milli,0n);
  if(total===0n)throw new Error('Informe consumo total maior que zero.');
  return {conventional,consumption,total};
}
function lookup(snapshot,options,source,today){
  const r=queryHistoricalTariffs(snapshot,options,source,today);
  if(!r)return null;
  const n=r.paginacao.total;
  return {fonte:r.fonte,situacao:n>1?'multiplos_registros':r.situacao,
    registros_correspondentes:n,tarifa:n===1?r.dados[0]:null};
}
export function simulateWhiteTariff(snapshot,options,source,today=saoPauloDate()){
  const conventional=lookup(snapshot,options.conventional,source,today);
  if(!conventional)return null;
  const {fonte,...baseline}=conventional;
  const postos=options.consumption.map(({key,milli,options:q})=>{
    const {fonte:_,...match}=lookup(snapshot,q,source,today);
    const tariff=match.tarifa;
    return {posto:key,consumo_kwh:Number(milli)/1000,...match,
      te_tusd:tariff?Number(rateSum(tariff))/1e8:null};
  });
  const complete=baseline.tarifa!==null&&postos.every(p=>p.tarifa!==null);
  let branca=null,convencional=null,diferenca=null;
  if(complete){
    const white=postos.reduce((n,p,i)=>n+rateSum(p.tarifa)*options.consumption[i].milli,0n);
    const a=toCents(white),b=toCents(rateSum(baseline.tarifa)*options.total);
    branca=reais(a);convencional=reais(b);diferenca=reais(b-a);
  }
  return {sucesso:true,simulacao_completa:complete,consumo_total_kwh:Number(options.total)/1000,
    postos,tarifa_convencional:{...baseline,te_tusd:baseline.tarifa?Number(rateSum(baseline.tarifa))/1e8:null},
    valores_estimados:{branca,convencional,diferenca_convencional_menos_branca:diferenca,moeda:'BRL'},
    metodologia:'Consumo por posto × (TE + TUSD); convencional sobre o mesmo consumo total. Sem tributos, bandeiras ou demais cobranças.',
    fonte};
}
