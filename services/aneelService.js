import axios from 'axios';
import csv from 'csv-parser';
import { pipeline } from 'node:stream/promises';
import { officialFilters } from './tariffModel.js';

const API = 'https://dadosabertos.aneel.gov.br/api/3/action/';
const TARIFFS = 'fcf2906c-7c32-4b9b-a637-054e7a5234f4';
const FLAGS = '0591b8f6-fe54-437b-b72b-1aa2efd46e42';
const client = axios.create({ timeout: 30000, maxRedirects: 0 });
async function datastore(resource, filters = {}) {
  const records = [];
  const limit = 1000;
  let total;
  do {
    const { data } = await client.get(API + 'datastore_search', {
      params: { resource_id: resource, filters: JSON.stringify(filters), limit, offset: records.length, sort: '_id asc' },
    });
    const result = data?.result;
    if (!data?.success || !Array.isArray(result?.records) || !Number.isSafeInteger(result.total) ||
        result.total < 0 || result.total > 20000 ||
        (total !== undefined && result.total !== total)) throw new Error('Invalid ANEEL datastore response');
    total = result.total;
    if (!result.records.length && records.length < total) throw new Error('Incomplete ANEEL datastore response');
    records.push(...result.records);
  } while (records.length < total);
  if (records.length !== total || new Set(records.map(row => row._id)).size !== total) {
    throw new Error('Inconsistent ANEEL pagination');
  }
  return records;
}
export const obterTarifasResidenciais = () => datastore(TARIFFS, officialFilters);
export const obterBandeirasANEEL = () => datastore(FLAGS);
export const obterDistribuidorasCSV = async () => {
  const { data } = await client.get(API + 'package_show', { params: { id: 'tarifas-distribuidoras-energia-eletrica' } });
  const resource = data?.result?.resources?.find(r => r.format === 'CSV' &&
    r.name === 'tarifas-homologadas-distribuidoras-energia-eletrica.csv');
  if (!data?.success || !resource) throw new Error('Arquivo CSV de tarifas não encontrado');
  return resource.url;
};
export const lerDistribuidorasCSVDireto = async csvUrl => {
  const url = new URL(csvUrl);
  if (url.protocol !== 'https:' || url.hostname !== 'dadosabertos.aneel.gov.br') throw new Error('Invalid ANEEL CSV URL');
  const { data } = await client.get(url.href, { responseType: 'stream', signal: AbortSignal.timeout(120000) });
  const resultados = [];
  await pipeline(data, csv({ separator: ';', mapHeaders: ({header}) => header.replace(/^\uFEFF/, '') }),
    async source => { for await (const row of source) resultados.push(row); });
  return resultados;
};
