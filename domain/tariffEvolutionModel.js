import { parseHistoricalQuery } from './historicalTariffModel.js';
import { saoPauloDate } from './tariffModel.js';

const DAY=86400000;
const fields=['classe','subclasse','subgrupo','modalidade','posto','unidade'];
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const iso=ms=>new Date(ms).toISOString().slice(0,10);

export function parseEvolutionQuery(query,today=saoPauloDate()) {
  // Reuse the point-in-time validator without changing its public contract.
  const {data_inicio,data_fim,...rest}=query;
  if(Object.hasOwn(rest,'data'))throw new Error('Use data_inicio e data_fim.');
  for(const key of fields)if(!Object.hasOwn(rest,key))
    throw new Error('Informe o parâmetro '+key+' para comparar uma única série tarifária.');
  const start=parseHistoricalQuery({...rest,data:data_inicio},today);
  const end=parseHistoricalQuery({...rest,data:data_fim},today);
  if(start.data>end.data)throw new Error('data_inicio deve ser anterior ou igual a data_fim.');
  return {...start,data_inicio:start.data,data_fim:end.data};
}

// Sweep interval boundaries rather than iterating through every calendar day.
// Coverage counts distinct source rows; a competing resolution is never selected.
function coverage(rows,start,end) {
  const first=Date.parse(start),last=Date.parse(end)+DAY;
  const events=new Map([[first,0],[last,0]]);
  for(const row of rows){
    const a=Date.parse(row.inicio_intervalo),b=Date.parse(row.fim_intervalo)+DAY;
    events.set(a,(events.get(a)??0)+1);
    events.set(b,(events.get(b)??0)-1);
  }
  const dates=[...events.keys()].sort((a,b)=>a-b);
  const result={dias_solicitados:(last-first)/DAY,dias_sem_registro:0,dias_com_um_registro:0,
    dias_com_multiplos_registros:0,lacunas:[],sobreposicoes:[]};
  let count=0;
  const append=(list,a,b)=>{
    const previous=list.at(-1);
    if(previous&&Date.parse(previous.fim)+DAY===a)previous.fim=iso(b-DAY);
    else list.push({inicio:iso(a),fim:iso(b-DAY)});
  };
  for(let i=0;i<dates.length-1;i++){
    const a=dates[i],b=dates[i+1];
    count+=events.get(a);
    const days=(b-a)/DAY;
    if(count===0){result.dias_sem_registro+=days;append(result.lacunas,a,b);}
    else if(count===1)result.dias_com_um_registro+=days;
    else {result.dias_com_multiplos_registros+=days;append(result.sobreposicoes,a,b);}
  }
  return result;
}

export function queryTariffEvolution(snapshot,options,source,today=saoPauloDate()) {
  const age=(Date.parse(today)-Date.parse(snapshot?.date))/DAY;
  if(!Number.isFinite(age)||age<0||age>7)return null;
  const {cnpj,data_inicio,data_fim,filters,pagina,limite}=options;
  const records=snapshot.groups.get(cnpj);
  const rows=(records??[]).map(s=>JSON.parse(s));
  const matching=rows.filter(row=>Object.entries(filters).every(([key,value])=>normalize(row[key])===value));
  const intervals=matching.filter(row=>row.inicio_vigencia<=data_fim&&row.fim_vigencia>=data_inicio)
    .map(row=>({...row,inicio_intervalo:row.inicio_vigencia<data_inicio?data_inicio:row.inicio_vigencia,
      fim_intervalo:row.fim_vigencia>data_fim?data_fim:row.fim_vigencia}))
    .sort((a,b)=>cmp(a.inicio_intervalo,b.inicio_intervalo)||cmp(a.fim_intervalo,b.fim_intervalo)||
      cmp(JSON.stringify(a),JSON.stringify(b)));
  const situacao=intervals.length?'encontrado':!records?'cnpj_sem_registros':
    !matching.length?'sem_correspondencia_aos_filtros':'sem_vigencia_no_intervalo';
  return {sucesso:true,dados:intervals.slice((pagina-1)*limite,pagina*limite),situacao,
    intervalo:{data_inicio,data_fim},cobertura:coverage(intervals,data_inicio,data_fim),
    paginacao:{pagina,limite,total:intervals.length,total_paginas:Math.ceil(intervals.length/limite)},
    fonte:{url:source,data_coleta:snapshot.date,data_geracao:snapshot.generation,
      primeira_vigencia_observada:snapshot.earliest,ultima_vigencia_observada:snapshot.latest,
      registros_historicos:snapshot.total}};
}
