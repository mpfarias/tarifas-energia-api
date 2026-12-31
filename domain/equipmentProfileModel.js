import {parseEquipmentQuery} from './equipmentConsumptionModel.js';
import {resolveEnergyReference,nano,round,energyCents,money,kwh} from './energySavingsModel.js';
import {saoPauloDate} from './tariffModel.js';

const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const limit=1000000000000000n; // 1,000,000 kWh per declared month (numeric safety).
export const equipmentProfileId=/^[A-Za-z0-9._:-]{1,64}$/;
export function parseEquipmentProfile(body,today=saoPauloDate()){
  if(!exact(body,['cnpj','data','bandeira_aplicavel','equipamentos']))throw new Error('Informe somente cnpj, data, bandeira_aplicavel e equipamentos.');
  if(typeof body.bandeira_aplicavel!=='boolean')throw new Error('Informe bandeira_aplicavel como booleano.');
  if(!Array.isArray(body.equipamentos)||body.equipamentos.length<1||body.equipamentos.length>50)throw new Error('Informe de 1 a 50 equipamentos.');
  const ids=new Set();let total=0n;
  const items=body.equipamentos.map(item=>{
    if(!exact(item,['id','nome','quantidade','potencia_w','horas_por_dia','dias']))throw new Error('Cada equipamento requer id, nome, quantidade, potencia_w, horas_por_dia e dias.');
    if(typeof item.id!=='string'||!equipmentProfileId.test(item.id)||ids.has(item.id))throw new Error('Informe id válido e único por equipamento.');
    ids.add(item.id);
    if(typeof item.nome!=='string'||item.nome.length>80||!item.nome.trim()||item.nome!==item.nome.trim()||/[\p{Cc}\p{Cf}\p{Cs}]/u.test(item.nome))throw new Error('Informe nome de 1 a 80 caracteres, sem controles ou espaços nas extremidades.');
    if(!Number.isInteger(item.quantidade)||item.quantidade<1||item.quantidade>1000)throw new Error('Informe quantidade inteira entre 1 e 1000.');
    if(!Number.isInteger(item.dias)||item.dias<1||item.dias>31)throw new Error('Informe dias inteiros entre 1 e 31.');
    const usage=parseEquipmentQuery({cnpj:body.cnpj,data:body.data,potencia_w:item.potencia_w,horas_por_dia:item.horas_por_dia,dias:String(item.dias)},today);
    const consumption=nano(usage)*BigInt(item.quantidade);
    total+=consumption;
    if(total>limit)throw new Error('Consumo total mensal excede 1000000 kWh.');
    return {id:item.id,nome:item.nome,quantidade:item.quantidade,usage,consumption};
  });
  return {items,total,lookup:items[0].usage.lookup,includeFlag:body.bandeira_aplicavel};
}
const methodology='B1 residencial convencional: soma quantidade × potência média (W) × horas/dia × dias / 1000 por equipamento. Mesmo CNPJ e data; ranking decrescente de consumo, empates na ordem de entrada. Projeção anual repete 12 períodos mensais idênticos com preço fixo; não é previsão. Custos arredondados independentemente aos centavos; ajuste de arredondamento reconcilia soma dos itens com total. Sem tributos, disponibilidade, iluminação pública ou demais cobranças; não é fatura.';
export function estimateEquipmentProfile(snapshot,options,source,history,announcements,today=saoPauloDate()){
  const reference=resolveEnergyReference(snapshot,options.lookup,options.includeFlag,source,history,announcements,today);
  if(!reference)return null;
  const {complete,rate}=reference,{total,items}=options;
  const cents=n=>energyCents(n*rate);
  const price=n=>complete?money(n*rate):null;
  const sorted=[...items].sort((a,b)=>a.consumption>b.consumption?-1:a.consumption<b.consumption?1:0);
  const rows=sorted.map((item,i)=>({
    id:item.id,nome:item.nome,quantidade:item.quantidade,potencia_w:Number(item.usage.power)/1000,horas_por_dia:Number(item.usage.hours)/1000,dias:item.usage.days,
    posicao:i+1,consumo_mensal_kwh:kwh(item.consumption),consumo_anual_kwh:kwh(item.consumption*12n),
    participacao_percentual:total===0n?null:Number(round(item.consumption*10000n,total))/100,
    custo_mensal:price(item.consumption),custo_anual:price(item.consumption*12n)
  }));
  const adjustment=period=>complete?Number(cents(total*period)-items.reduce((sum,item)=>sum+cents(item.consumption*period),0n))/100:null;
  return {sucesso:true,estimativa_completa:complete,dados:{...reference.dados,quantidade_equipamentos:items.reduce((s,i)=>s+i.quantidade,0),equipamentos:rows,
    consumo_mensal_kwh:kwh(total),consumo_anual_kwh:kwh(total*12n),custo_mensal:price(total),custo_anual:price(total*12n),
    ajuste_arredondamento_mensal:adjustment(1n),ajuste_arredondamento_anual:adjustment(12n),maior_consumidor_id:total===0n?null:rows[0].id,moeda:'BRL'},
    metodologia:methodology,fonte:reference.fonte,fonte_bandeira:reference.fonte_bandeira};
}
