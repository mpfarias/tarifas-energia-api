import { isCurrent, saoPauloDate } from './tariffModel.js';

const day=86400000;
const validDate=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const fields=['classe','subclasse','subgrupo','modalidade','posto','unidade'];

// Keep compact canonical JSON strings by CNPJ, not a second full object graph.
export function createHistoricalCollector(mapRow,{minSourceRows=300000,minTariffs=80000,minDistributors=100,maxTariffs=200000}={}) {
  const groups=new Map();
  let count=0,total=0,earliest=null,latest=null;
  return {
    add(raw) {
      count++;
      const mapped=mapRow(raw);
      if(!mapped)return;
      // Current INDGER state coverage is not historical evidence.
      const {estados,referencia_estados,...row}=mapped;
      let group=groups.get(row.cnpj);
      if(!group){group=new Set();groups.set(row.cnpj,group);}
      const encoded=JSON.stringify(row);
      if(group.has(encoded))return;
      group.add(encoded);total++;
      if(total>maxTariffs)throw new Error('Historical tariff capacity exceeded');
      if(earliest===null||row.inicio_vigencia<earliest)earliest=row.inicio_vigencia;
      if(latest===null||row.fim_vigencia>latest)latest=row.fim_vigencia;
    },
    finish({date,generation},previous) {
      if(count<minSourceRows||total<minTariffs||groups.size<minDistributors||
          (previous && (count<previous.sourceRows*0.9||total<previous.total*0.9||groups.size<previous.groups.size*0.9||earliest>previous.earliest)))
        throw new Error('Incomplete or substantially regressed historical tariff dataset');
      for(const [key,group] of groups)groups.set(key,[...group].sort());
      return {groups,total,earliest,latest,date,generation,sourceRows:count};
    }
  };
}

export function parseHistoricalQuery(query,today=saoPauloDate()) {
  const filters={};
  for(const [key,value] of Object.entries(query)) {
    if(!['cnpj','data','pagina','limite',...fields].includes(key)||typeof value!=='string'||
      !value.trim()||value.length>120||/[\x00-\x1f\x7f]/.test(value))
      throw new Error('Parâmetro inválido: '+key.slice(0,120));
    if(fields.includes(key))filters[key]=normalize(value);
  }
  const input=query.cnpj?.trim();
  if(!input||!(/^\d{14}$/.test(input)||/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(input)))
    throw new Error('Informe um CNPJ com 14 dígitos ou máscara padrão.');
  if(!validDate(query.data)||query.data>today)throw new Error('Informe uma data válida (AAAA-MM-DD), não futura.');
  if(filters.unidade&&!['r$/kwh','r$/kw'].includes(filters.unidade))throw new Error('Unidade inválida.');
  const number=(key,fallback,max)=>{
    if(query[key]===undefined)return fallback;
    if(!/^\d+$/.test(query[key])||Number(query[key])<1||Number(query[key])>max)throw new Error('Parâmetro inválido: '+key);
    return Number(query[key]);
  };
  return {cnpj:input.replace(/\D/g,''),data:query.data,filters,pagina:number('pagina',1,10000),limite:number('limite',50,100)};
}

export function queryHistoricalTariffs(snapshot,options,source,today=saoPauloDate()) {
  const age=(Date.parse(today)-Date.parse(snapshot?.date))/day;
  if(!Number.isFinite(age)||age<0||age>7)return null;
  const {cnpj,data,filters,pagina,limite}=options;
  const records=snapshot.groups.get(cnpj);
  const valid=(records??[]).map(s=>JSON.parse(s)).filter(r=>isCurrent(r,data));
  const matches=valid.filter(r=>Object.entries(filters).every(([key,value])=>normalize(r[key])===value));
  const situacao=matches.length?'encontrado':!records?'cnpj_sem_registros':!valid.length?'sem_vigencia_na_data':'sem_correspondencia_aos_filtros';
  return {sucesso:true,dados:matches.slice((pagina-1)*limite,pagina*limite),
    situacao,paginacao:{pagina,limite,total:matches.length,total_paginas:Math.ceil(matches.length/limite)},
    fonte:{url:source,data_coleta:snapshot.date,data_geracao:snapshot.generation,vigencia_em:data,
      primeira_vigencia_observada:snapshot.earliest,ultima_vigencia_observada:snapshot.latest,
      registros_historicos:snapshot.total}};
}
