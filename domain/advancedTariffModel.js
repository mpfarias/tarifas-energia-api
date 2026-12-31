import { SOURCE } from './aneelSource.js';
import { isCurrent, saoPauloDate } from './tariffModel.js';

const day = 86400000;
const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const fields = ['uf','distribuidora','classe','subgrupo','subclasse','modalidade','posto','unidade'];
const states = new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '));
export function parseAdvancedQuery(query) {
  const filters = {};
  for (const [k,v] of Object.entries(query)) {
    if (![...fields,'pagina','limite'].includes(k) || typeof v !== 'string' || !v.trim() ||
        v.length > 120 || /[\x00-\x1f\x7f]/.test(v)) throw new Error('Parâmetro inválido: ' + k.slice(0,120));
    if (fields.includes(k)) filters[k] = normalize(v);
  }
  if (filters.uf && !states.has(filters.uf.toUpperCase())) throw new Error('UF inválida.');
  if (filters.unidade && !['r$/kwh','r$/kw'].includes(filters.unidade)) throw new Error('Unidade inválida.');
  const number = (k, fallback, max) => {
    if (query[k] === undefined) return fallback;
    if (!/^\d+$/.test(query[k]) || Number(query[k]) < 1 || Number(query[k]) > max)
      throw new Error('Parâmetro inválido: ' + k);
    return Number(query[k]);
  };
  return { filters, pagina:number('pagina',1,10000), limite:number('limite',50,100) };
}

export function queryAdvancedTariffs(snapshot, options, today = saoPauloDate()) {
  const age = (Date.parse(today)-Date.parse(snapshot?.date))/day;
  if (!Number.isFinite(age) || age < 0 || age > 7) return null;
  const {filters,pagina,limite} = options;
  const matches = snapshot.rows.filter(row => isCurrent(row,today) &&
    Object.entries(filters).every(([k,v]) => k === 'uf' ? row.estados.includes(v.toUpperCase()) :
      k === 'distribuidora' ? normalize(row[k]).includes(v) : normalize(row[k]) === v));
  return { sucesso:true, dados:matches.slice((pagina-1)*limite,pagina*limite),
    paginacao:{pagina,limite,total:matches.length,total_paginas:Math.ceil(matches.length/limite)},
    fonte:{url:SOURCE, data_coleta:snapshot.date, data_geracao:snapshot.generation, vigencia_em:today} };
}
