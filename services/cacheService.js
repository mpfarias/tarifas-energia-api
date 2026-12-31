import { readFileSync } from 'node:fs';
import { obterTarifasResidenciais } from './aneelService.js';
import { coalesceRefresh } from './cacheRefresh.js';
import { isCurrent, selectResidential, saoPauloDate } from '../domain/tariffModel.js';

const snapshot = JSON.parse(readFileSync(new URL('../data/tarifas-residenciais-snapshot.json', import.meta.url), 'utf8'));
const emptyRows = Object.freeze([]);
const empty = Object.freeze({ rows: emptyRows, source: null });
const fresh = (date, today) => {
  const age = (Date.parse(today) - Date.parse(date)) / 86400000;
  return Number.isFinite(age) && age >= 0 && age <= 7;
};

// Use only a recent official capture and still enforce each tariff's validity.
export function snapshotTariffs(today = saoPauloDate(), capture = snapshot) {
  return fresh(capture.retrieved_on, today) ? selectResidential(capture.records, today) : [];
}

// State is private to each instance. Publication replaces rows and provenance
// together; neither the input data nor returned rows can mutate a capture.
export function createResidentialCache({ load = obterTarifasResidenciais, capture = snapshot, today = saoPauloDate } = {}) {
  let state = empty;
  function publish(rows, type, date) {
    const immutableRows = Object.freeze(rows.map(row => Object.freeze({
      ...row, estados: Object.freeze([...row.estados]),
    })));
    state = Object.freeze({ rows: immutableRows, source: Object.freeze({ type, date }) });
  }
  function getSnapshot() {
    if (!state.source) return state;
    const date = today();
    if (!fresh(state.source.date, date)) return Object.freeze({ rows: emptyRows, source: state.source });
    const rows = state.rows.filter(row => isCurrent(row, date));
    return rows.length === state.rows.length ? state : Object.freeze({ rows: Object.freeze(rows), source: state.source });
  }
  function initialize() {
    if (state.rows.length) return;
    const rows = snapshotTariffs(today(), capture);
    if (rows.length) {
      publish(rows, 'aneel-snapshot', capture.retrieved_on);
      console.log(`Cache ANEEL fallback: ${rows.length} tarifas, snapshot ${capture.retrieved_on}.`);
    }
  }
  const refresh = coalesceRefresh(async () => {
    const records = await load();
    const date = today();
    const rows = selectResidential(records, date);
    if (!rows.length) throw new Error('A ANEEL não retornou tarifas residenciais vigentes.');
    publish(rows, 'aneel-live', date);
    console.log(`Cache ANEEL: ${rows.length} tarifas residenciais vigentes.`);
  });
  return Object.freeze({ getSnapshot, initialize, refresh });
}

const residentialCache = createResidentialCache();
export const getResidentialSnapshot = residentialCache.getSnapshot;
export const initializeTariffCache = residentialCache.initialize;
export const carregarDistribuidorasResidenciais = residentialCache.refresh;
