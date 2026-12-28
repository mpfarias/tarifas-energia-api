import {parseHistoricalQuery,queryHistoricalTariffs} from './historicalTariffModel.js';
import {saoPauloDate} from './tariffModel.js';

export const MAX_BATCH=20;
const keys=['id','cnpj','data','classe','subclasse','subgrupo','modalidade','posto','unidade'];
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);

export function parseTariffBatch(body,today=saoPauloDate()){
  if(!object(body)||Object.keys(body).length!==1||!Object.hasOwn(body,'consultas')||
     !Array.isArray(body.consultas)||body.consultas.length<1||body.consultas.length>MAX_BATCH)
    throw new Error('Informe consultas com 1 a '+MAX_BATCH+' objetos.');
  const ids=new Set();
  return body.consultas.map((item,index)=>{
    if(!object(item)||Object.keys(item).length!==keys.length||
       !keys.every(key=>Object.hasOwn(item,key)))
      throw new Error('Campos inválidos na consulta '+(index+1)+'.');
    const {id,...params}=item;
    if(typeof id!=='string'||!/^[A-Za-z0-9._:-]{1,64}$/.test(id)||ids.has(id))
      throw new Error('Identificador inválido ou duplicado na consulta '+(index+1)+'.');
    ids.add(id);
    // Construct in canonical field order so equivalent requests can share one lookup.
    const query=Object.fromEntries(keys.slice(1).map(key=>[key,params[key]]));
    try{return {id,options:parseHistoricalQuery({...query,limite:'1'},today)};}
    catch(error){throw new Error('Consulta '+(index+1)+': '+error.message);}
  });
}

export function queryTariffBatch(snapshot,queries,source,today=saoPauloDate()){
  const memo=new Map(),dados=[];
  let fonte;
  for(const {id,options} of queries){
    const key=JSON.stringify(options);
    if(!memo.has(key)){
      const result=queryHistoricalTariffs(snapshot,options,source,today);
      if(!result)return null;
      const {vigencia_em:_,...metadata}=result.fonte;
      fonte??=metadata;
      const count=result.paginacao.total;
      const tarifa=count===1?result.dados[0]:null;
      memo.set(key,{situacao:count>1?'multiplos_registros':result.situacao,
        registros_correspondentes:count,tarifa,te_tusd:tarifa?Number((tarifa.te+tarifa.tusd).toFixed(8)):null});
    }
    dados.push({id,cnpj:options.cnpj,data:options.data,...memo.get(key)});
  }
  const unique=dados.filter(row=>row.tarifa!==null).length;
  return {sucesso:true,dados,lote_completo:unique===dados.length,
    resumo:{solicitadas:dados.length,com_tarifa_unica:unique,
      sem_registro:dados.filter(row=>row.registros_correspondentes===0).length,
      ambiguas:dados.filter(row=>row.registros_correspondentes>1).length},fonte};
}
