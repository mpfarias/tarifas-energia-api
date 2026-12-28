import axios from 'axios';
import csv from 'csv-parser';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { readFileSync } from 'node:fs';
import { coalesceRefresh } from './cacheRefresh.js';
import { decimal, isCurrent, saoPauloDate } from './tariffModel.js';

export const SOURCE = 'https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4/download/tarifas-homologadas-distribuidoras-energia-eletrica.csv';
const coverage = JSON.parse(readFileSync(new URL('../data/distribuidoras-uf.json', import.meta.url), 'utf8')).distribuidoras;
const required = ['DatGeracaoConjuntoDados','DscREH','SigAgente','NumCNPJDistribuidora','DatInicioVigencia','DatFimVigencia','DscBaseTarifaria','DscSubGrupo','DscModalidadeTarifaria','DscClasse','DscSubClasse','DscDetalhe','NomPostoTarifario','DscUnidadeTerciaria','SigAgenteAcessante','VlrTUSD','VlrTE'];
const day = 86400000;
const maxBytes = 160 * 1024 * 1024;
const normalize = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;

export function mapAdvancedRow(row) {
  if (row.DscBaseTarifaria !== 'Tarifa de Aplicação' || row.SigAgenteAcessante !== 'Não se aplica' ||
      row.DscDetalhe !== 'Não se aplica' || row.DscModalidadeTarifaria === 'Geração' ||
      !['MWh','kW'].includes(row.DscUnidadeTerciaria)) return null;
  const te = decimal(row.VlrTE), tusd = decimal(row.VlrTUSD);
  if (te === null || tusd === null ||
      !/^\d{14}$/.test(row.NumCNPJDistribuidora) || !row.SigAgente ||
      !validDate(row.DatInicioVigencia) || !validDate(row.DatFimVigencia) ||
      row.DatInicioVigencia > row.DatFimVigencia ||
      ![row.DscClasse,row.DscSubClasse,row.DscSubGrupo,row.DscModalidadeTarifaria,row.NomPostoTarifario].every(Boolean)) {
    throw new Error('Invalid official tariff record');
  }
  const loc = coverage[row.NumCNPJDistribuidora];
  const divisor = row.DscUnidadeTerciaria === 'MWh' ? 1000 : 1;
  return {
    distribuidora: row.SigAgente, cnpj: row.NumCNPJDistribuidora,
    estados: loc?.estados ?? [], referencia_estados: loc?.competencia ?? null,
    classe: row.DscClasse, subclasse: row.DscSubClasse, subgrupo: row.DscSubGrupo,
    modalidade: row.DscModalidadeTarifaria, posto: row.NomPostoTarifario,
    unidade: divisor === 1000 ? 'R$/kWh' : 'R$/kW',
    te: Number((te / divisor).toFixed(8)), tusd: Number((tusd / divisor).toFixed(8)),
    inicio_vigencia: row.DatInicioVigencia, fim_vigencia: row.DatFimVigencia,
    resolucao: row.DscREH || null,
  };
}

// Stream the official CSV once per day, not once per public request.
export async function parseAdvancedCSV(stream, today = saoPauloDate(), {minRows = 100000, minTariffs = 1000} = {}) {
  if (!validDate(today)) throw new Error('Invalid retrieval date');
  const horizon = new Date(Date.parse(today) + 7 * day).toISOString().slice(0,10);
  let bytes = 0, count = 0, generation, headersOK = false;
  const unique = new Map();
  const limiter = new Transform({transform(chunk, _, cb) {
    bytes += chunk.length;
    cb(bytes > maxBytes ? new Error('ANEEL CSV exceeds size limit') : null, chunk);
  }});
  const parser = csv({separator:';', strict:true, maxRowBytes:65536,
    mapHeaders: ({header}) => header.replace(/^\uFEFF/, '')});
  parser.on('headers', headers => {
    headersOK = new Set(headers).size === headers.length && required.every(h => headers.includes(h));
    if (!headersOK) parser.destroy(new Error('Unexpected ANEEL CSV schema'));
  });
  await pipeline(stream, limiter, parser, async source => {
    for await (const row of source) {
      count++;
      generation ??= row.DatGeracaoConjuntoDados;
      if (!validDate(generation) || generation !== row.DatGeracaoConjuntoDados || generation > today)
        throw new Error('Inconsistent ANEEL dataset date');
      if (row.DatFimVigencia < today || row.DatInicioVigencia > horizon) continue;
      const mapped = mapAdvancedRow(row);
      if (mapped) unique.set(JSON.stringify(mapped), mapped);
      if (unique.size > 50000) throw new Error('ANEEL active tariff limit exceeded');
    }
  });
  const rows = [...unique.entries()].sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0).map(([,r])=>r);
  if (!headersOK || count < minRows || rows.filter(r=>isCurrent(r,today)).length < minTariffs)
    throw new Error('Incomplete ANEEL CSV');
  return { rows, date:today, generation };
}

let snapshot;
export const refreshAdvancedTariffs = coalesceRefresh(async () => {
  const {data} = await axios.get(SOURCE, {responseType:'stream', timeout:30000, maxRedirects:0,
    signal:AbortSignal.timeout(180000)});
  const next = await parseAdvancedCSV(data);
  snapshot = next; // Atomic replacement only after complete validation.
  console.log('Advanced ANEEL tariff cache loaded:', next.rows.length);
});
export const getAdvancedSnapshot = () => snapshot;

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
