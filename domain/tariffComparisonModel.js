import { parseHistoricalQuery, queryHistoricalTariffs } from './historicalTariffModel.js';
import { saoPauloDate } from './tariffModel.js';

const dimensions=['classe','subclasse','subgrupo','modalidade','posto','unidade'];
const maxDistributors=10;

export function parseComparisonQuery(query,today=saoPauloDate()) {
  const {cnpjs,...rest}=query;
  if(typeof cnpjs!=='string'||cnpjs.length>200||/[\x00-\x1f\x7f]/.test(cnpjs))
    throw new Error('Informe de 2 a 10 CNPJs separados por vírgula.');
  const list=cnpjs.split(',').map(s=>s.trim());
  if(list.length<2||list.length>maxDistributors)
    throw new Error('Informe de 2 a 10 CNPJs separados por vírgula.');
  if(Object.keys(rest).some(key=>!['data',...dimensions].includes(key)))
    throw new Error('Parâmetro não suportado na comparação.');
  for(const key of dimensions)if(!Object.hasOwn(rest,key))
    throw new Error('Informe o parâmetro '+key+' para comparar a mesma categoria tarifária.');
  const queries=list.map(cnpj=>parseHistoricalQuery({...rest,cnpj,limite:'1'},today));
  if(new Set(queries.map(q=>q.cnpj)).size!==queries.length)
    throw new Error('CNPJs duplicados não são permitidos.');
  return queries;
}

export function queryTariffComparison(snapshot,queries,source,today=saoPauloDate()) {
  const dados=[];
  let fonte;
  for(const query of queries){
    const result=queryHistoricalTariffs(snapshot,query,source,today);
    if(!result)return null;
    fonte??=result.fonte;
    const count=result.paginacao.total;
    const single=count===1?result.dados[0]:null;
    dados.push({cnpj:query.cnpj,situacao:count>1?'multiplos_registros':result.situacao,
      registros_correspondentes:count,tarifa:single,
      te_tusd:single?Number((single.te+single.tusd).toFixed(8)):null});
  }
  const unique=dados.filter(row=>row.tarifa!==null).length;
  return {sucesso:true,dados,comparacao_completa:unique===dados.length,
    resumo:{solicitadas:dados.length,com_tarifa_unica:unique,
      sem_registro:dados.filter(row=>row.registros_correspondentes===0).length,
      ambiguas:dados.filter(row=>row.registros_correspondentes>1).length},fonte};
}
