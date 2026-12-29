import {parseEquipmentQuery} from './equipmentConsumptionModel.js';
import {estimateDetailedResidential} from './detailedResidentialModel.js';
import {saoPauloDate} from './tariffModel.js';

const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const exactKeys=(value,keys)=>object(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const methodology='B1 residencial convencional: compara potência média × horas/dia × dias / 1000 na mesma tarifa de referência. Economia = custo atual menos custo proposto, com sinal. Projeção anual = 12 períodos idênticos, sem previsão tarifária. Retorno simples = investimento incremental / economia mensal não arredondada; não inclui juros, manutenção ou depreciação. Sem tributos, custo de disponibilidade, iluminação pública ou demais cobranças; não é fatura. Valores arredondados separadamente aos centavos.';
function investmentCents(value){
  if(typeof value!=='string'||!/^\d{1,8}(?:\.\d{1,2})?$/.test(value)||Number(value)>10000000)
    throw new Error('Informe investimento_reais entre 0 e 10000000, com até duas casas decimais.');
  const [whole,fraction='']=value.split('.');
  return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
}
export function parseEnergySavings(body,today=saoPauloDate(),requireInvestment=false){
  const keys=['cnpj','data','dias','bandeira_aplicavel','atual','proposto'];
  if(requireInvestment||object(body)&&Object.hasOwn(body,'investimento_reais'))keys.push('investimento_reais');
  if(!exactKeys(body,keys))throw new Error('Informe somente cnpj, data, dias, bandeira_aplicavel, atual, proposto e investimento_reais quando aplicável.');
  if(typeof body.bandeira_aplicavel!=='boolean')throw new Error('Informe bandeira_aplicavel como booleano; false exclui bandeiras da estimativa.');
  if(!Number.isInteger(body.dias)||body.dias<1||body.dias>31)throw new Error('Informe dias como inteiro entre 1 e 31.');
  const parse=scenario=>{
    if(!exactKeys(scenario,['potencia_w','horas_por_dia']))throw new Error('Cada cenário deve conter apenas potencia_w e horas_por_dia.');
    return parseEquipmentQuery({cnpj:body.cnpj,data:body.data,dias:String(body.dias),...scenario},today);
  };
  return {atual:parse(body.atual),proposto:parse(body.proposto),includeFlag:body.bandeira_aplicavel,
    investment:Object.hasOwn(body,'investimento_reais')?investmentCents(body.investimento_reais):null};
}
export const nano=o=>o.power*o.hours*BigInt(o.days);
const units=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1000000?BigInt(n.toFixed(8).replace('.','')):null;
export function round(n,d){return n<0n?-round(-n,d):(2n*n+d)/(2n*d);}
const divisor=1000000000000000n;
export const energyCents=n=>round(n,divisor);
export const money=n=>Number(energyCents(n))/100;
export const kwh=n=>Number(n)/1e9;
// JSON numbers cannot represent arbitrarily large hundredths precisely.
const safeHundredths=n=>n>BigInt(Number.MAX_SAFE_INTEGER)||n< -BigInt(Number.MAX_SAFE_INTEGER)?null:Number(n)/100;
export function resolveEnergyReference(snapshot,lookup,includeFlag,source,history,announcements,today=saoPauloDate()){
  const reference=estimateDetailedResidential(snapshot,{lookup,milli:0n},source,history,announcements,today);
  if(!reference)return null;
  const d=reference.dados,te=units(d.tarifa?.te),tusd=units(d.tarifa?.tusd);
  const flag=includeFlag?units(d.bandeira?.valor_adicional_kwh):0n;
  const complete=te!==null&&tusd!==null&&flag!==null;
  const rate=complete?te+tusd+flag:null;
  return {complete,rate,dados:{
    cnpj:d.cnpj,data:d.data,bandeira_aplicavel:includeFlag,
    situacao_tarifa:d.tarifa&&(te===null||tusd===null)?'registro_invalido':d.situacao_tarifa,
    registros_tarifa:d.registros_tarifa,tarifa:d.tarifa,
    situacao_bandeira:includeFlag?d.situacao_bandeira:'nao_incluida',
    bandeira:includeFlag?d.bandeira:null,
    tarifa_total_kwh:rate===null?null:Number(rate)/1e8},
    fonte:reference.fonte,fonte_bandeira:includeFlag?reference.fonte_bandeira:null};
}
export function simulateEnergySavings(snapshot,options,source,history,announcements,today=saoPauloDate()){
  const reference=resolveEnergyReference(snapshot,options.atual.lookup,options.includeFlag,source,history,announcements,today);
  if(!reference)return null;
  const {complete,rate}=reference;
  const a=nano(options.atual),b=nano(options.proposto),delta=a-b;
  const cost=usage=>complete?money(usage*rate):null;
  const scenario=(o,n)=>({potencia_w:Number(o.power)/1000,horas_por_dia:Number(o.hours)/1000,consumo_kwh:kwh(n),valor_estimado:cost(n)});
  const savings=complete?delta*rate:null;
  const months=options.investment!==null&&complete&&savings>0n?safeHundredths(round(options.investment*divisor*100n,savings)):null;
  const payback=options.investment===null?null:{
    investimento_reais:Number(options.investment)/100,
    meses:months,
    situacao:!complete?'dados_insuficientes':savings<=0n?'sem_economia_positiva':months===null?'fora_limite_numerico':'calculado'
  };
  return {sucesso:true,estimativa_completa:complete,dados:{
    ...reference.dados,dias:options.atual.days,
    atual:scenario(options.atual,a),proposto:scenario(options.proposto,b),
    economia_kwh:kwh(delta),economia_percentual:a===0n?null:safeHundredths(round(delta*10000n,a)),
    economia_mensal:savings===null?null:money(savings),
    economia_anual:savings===null?null:money(savings*12n),retorno:payback,moeda:'BRL'},
    metodologia:methodology,fonte:reference.fonte,fonte_bandeira:reference.fonte_bandeira};
}
