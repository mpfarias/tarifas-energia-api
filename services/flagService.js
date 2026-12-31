import bandeiras from '../data/bandeiras.js';
import { obterBandeirasANEEL } from './aneelService.js';
import { parseFlags } from '../domain/flagModel.js';
import { coalesceRefresh } from './cacheRefresh.js';
export const refreshFlags = coalesceRefresh(async () => {
  const next = parseFlags(await obterBandeirasANEEL());
  if (bandeiras.some(old => !next.some(row => row.mes === old.mes))) throw new Error('Incomplete ANEEL flag history');
  bandeiras.splice(0, bandeiras.length, ...next);
});
