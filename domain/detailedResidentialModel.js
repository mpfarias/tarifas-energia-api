import {parseHistoricalQuery,queryHistoricalTariffs} from './historicalTariffModel.js';
import {saoPauloDate} from './tariffModel.js';

export const FLAG_SOURCE='https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42';
const announcementSources={'2027-01':'https://www.gov.br/aneel/pt-br/assuntos/noticias/2026/ano-novo-comeca-com-bandeira-tarifaria-verde-em-janeiro'};
const fields=['cnpj','data','consumo_kwh','bandeira_aplicavel'];
const dimensions={classe:'Residencial',subclasse:'Residencial',subgrupo:'B1',modalidade:'Convencional',posto:'Não se aplica',unidade:'R$/kWh'};
const methodology='Consumo informado × TE, TUSD e adicional da bandeira da competência da data de referência. Estimativa B1 residencial convencional para unidade com bandeira aplicável declarada pelo solicitante. Componentes e total arredondados separadamente aos centavos; ajuste informa a diferença. Sem tributos, custo de disponibilidade, iluminação pública, descontos, demais cobranças ou rateio entre períodos. Não é fatura.';

export function parseDetailedResidentialQuery(query,today=saoPauloDate()){
  if(Object.keys(query).some(key=>!fields.includes(key)))throw new Error('Parâmetro não suportado na estimativa.');
  for(const key of fields)if(!Object.hasOwn(query,key))throw new Error('Informe '+key+'.');
  if(query.bandeira_aplicavel!=='true')throw new Error('Informe bandeira_aplicavel=true somente quando a unidade estiver sujeita à bandeira tarifária.');
  const value=query.consumo_kwh;
  if(typeof value!=='string'||!/^\d{1,7}(?:\.\d{1,3})?$/.test(value)||Number(value)>1000000)
    throw new Error('Informe consumo_kwh entre 0 e 1000000, com até três casas decimais.');
  const [whole,fraction='']=value.split('.');
  return {lookup:parseHistoricalQuery({cnpj:query.cnpj,data:query.data,...dimensions,limite:'1'},today),
    milli:BigInt(whole)*1000n+BigInt(fraction.padEnd(3,'0'))};
}
// Bound numeric conversion even for corrupted inputs. Cap is technical, not regulatory.
function rateUnits(value){
  return typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=1000000
    ?BigInt(value.toFixed(8).replace('.','')):null;
}
function roundCents(n){
  const d=1000000000n;
  return n<0n?-roundCents(-n):(2n*n+d)/(2n*d);
}
const money=n=>n===null?null:Number(n)/100;
function selectFlag(history,announcements,mes){
  const matches=history.filter(row=>row.mes===mes);
  const candidates=matches.length?matches:announcements.filter(row=>row.mes===mes);
  const url=matches.length?FLAG_SOURCE:announcementSources[mes]??null;
  if(candidates.length!==1)return {status:candidates.length?'multiplos_registros':'sem_registro',flag:null,rate:null,url:null,origem:null};
  const row=candidates[0],rate=rateUnits(row.valor_adicional_kwh);
  if(!url||rate===null||rate<0n||!['verde','amarela','vermelha','escassez_hidrica'].includes(row.tipo)||
     (row.tipo==='verde'&&rate!==0n)||(row.tipo==='vermelha'?![1,2].includes(row.patamar):Object.hasOwn(row,'patamar')))
    return {status:'registro_invalido',flag:null,rate:null,url:null,origem:null};
  return {status:'encontrado',flag:{mes,tipo:row.tipo,valor_adicional_kwh:row.valor_adicional_kwh,...(row.tipo==='vermelha'?{patamar:row.patamar}:{})},rate,url,origem:matches.length?'acionamento_aneel':'anuncio_aneel'};
}
export function estimateDetailedResidential(snapshot,options,source,history,announcements,today=saoPauloDate()){
  const result=queryHistoricalTariffs(snapshot,options.lookup,source,today);
  if(!result)return null;
  const count=result.paginacao.total,row=count===1?result.dados[0]:null;
  const te=row?rateUnits(row.te):null,tusd=row?rateUnits(row.tusd):null;
  const tariff=row&&te!==null&&tusd!==null?row:null;
  const mes=options.lookup.data.slice(0,7),flag=selectFlag(history,announcements,mes);
  const complete=tariff!==null&&flag.rate!==null;
  const {milli}=options;
  const teCost=tariff?roundCents(milli*te):null,tusdCost=tariff?roundCents(milli*tusd):null;
  const flagCost=flag.rate===null?null:roundCents(milli*flag.rate);
  const fullRate=complete?te+tusd+flag.rate:null;
  const total=complete?roundCents(milli*fullRate):null;
  return {sucesso:true,estimativa_completa:complete,
    dados:{cnpj:options.lookup.cnpj,data:options.lookup.data,competencia_bandeira:mes,consumo_kwh:Number(milli)/1000,
      bandeira_aplicavel:true,situacao_tarifa:count>1?'multiplos_registros':row&&!tariff?'registro_invalido':result.situacao,
      registros_tarifa:count,situacao_bandeira:flag.status,tarifa:tariff,bandeira:flag.flag,
      tarifa_total_kwh:fullRate===null?null:Number(fullRate)/1e8,
      valor_te:money(teCost),valor_tusd:money(tusdCost),valor_bandeira:money(flagCost),
      valor_estimado:money(total),ajuste_arredondamento:complete?money(total-teCost-tusdCost-flagCost):null,moeda:'BRL'},
    metodologia:methodology,fonte:result.fonte,fonte_bandeira:{competencia:mes,url:flag.url,origem:flag.origem}};
}
