import axios from 'axios';
import { officialFilters } from '../domain/tariffModel.js';

const API = 'https://dadosabertos.aneel.gov.br/api/3/action/';
const TARIFFS = 'fcf2906c-7c32-4b9b-a637-054e7a5234f4';
const FLAGS = '0591b8f6-fe54-437b-b72b-1aa2efd46e42';
const client = axios.create({ timeout: 30000, maxRedirects: 0, maxContentLength: 8 * 1024 * 1024 });

// Only the two fixed official resources are accepted. The injected HTTP
// client is for offline regression tests, never a public request parameter.
export async function datastore(resource, filters = {}, http = client) {
  if (![TARIFFS, FLAGS].includes(resource)) throw new Error('Unexpected ANEEL resource');
  const records = [];
  const limit = 1000;
  const deadline = AbortSignal.timeout(180000);
  let total, lastId = -1, bytes = 0;
  do {
    const { data } = await http.get(API + 'datastore_search', {
      params: { resource_id: resource, filters: JSON.stringify(filters), limit, offset: records.length, sort: '_id asc' },
      signal: deadline,
    });
    const result = data?.result;
    if (!data?.success || !Array.isArray(result?.records) || !Number.isSafeInteger(result.total) ||
        result.total < 0 || result.total > 20000 ||
        (total !== undefined && result.total !== total)) throw new Error('Invalid ANEEL datastore response');
    total = result.total;
    if (result.records.length !== Math.min(limit, total - records.length)) throw new Error('Inconsistent ANEEL page size');
    bytes += Buffer.byteLength(JSON.stringify(result.records));
    if (bytes > 32 * 1024 * 1024) throw new Error('ANEEL datastore exceeds aggregate size limit');
    for (const row of result.records) {
      if (!row || typeof row !== 'object' || Array.isArray(row) ||
          !Number.isSafeInteger(row._id) || row._id <= lastId)
        throw new Error('Invalid or duplicate ANEEL record ID');
      lastId = row._id;
      records.push(row);
    }
  } while (records.length < total);
  return records;
}
export const obterTarifasResidenciais = () => datastore(TARIFFS, officialFilters);
export const obterBandeirasANEEL = () => datastore(FLAGS);
