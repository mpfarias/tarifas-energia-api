import { readFileSync } from 'node:fs';
import { obterTarifasResidenciais } from './aneelService.js';
import { coalesceRefresh } from './cacheRefresh.js';
import { selectResidential, saoPauloDate } from '../domain/tariffModel.js';

const snapshot = JSON.parse(readFileSync(new URL('../data/tarifas-residenciais-snapshot.json', import.meta.url), 'utf8'));

// Use only a recent official capture and still enforce each tariff's validity.
export function snapshotTariffs(today = saoPauloDate(), capture = snapshot) {
  const age = (Date.parse(today) - Date.parse(capture.retrieved_on)) / 86400000;
  if (!Number.isFinite(age) || age < 0 || age > 7) return [];
  return selectResidential(capture.records, today);
}
export function initializeTariffCache() {
  const rows = snapshotTariffs();
  if (!global.cachedDistribuidoras?.length && rows.length) {
    global.cachedDistribuidoras = rows;
    global.tariffCacheSource = { type: 'aneel-snapshot', date: snapshot.retrieved_on };
    console.log(`Cache ANEEL fallback: ${rows.length} tarifas, snapshot ${snapshot.retrieved_on}.`);
  }
}

export const carregarDistribuidorasResidenciais = coalesceRefresh(async () => {
  try {
    const residenciais = selectResidential(await obterTarifasResidenciais());
    if (!residenciais.length) throw new Error('A ANEEL não retornou tarifas residenciais vigentes.');
    global.cachedDistribuidoras = residenciais;
    global.tariffCacheSource = { type: 'aneel-live', date: saoPauloDate() };
    console.log(`Cache ANEEL: ${residenciais.length} tarifas residenciais vigentes.`);
  } catch (error) {
    global.cachedDistribuidoras ??= [];
    throw error;
  }
});
