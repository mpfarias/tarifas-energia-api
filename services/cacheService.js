import { obterTarifasResidenciais } from './aneelService.js';
import { coalesceRefresh } from './cacheRefresh.js';
import { selectResidential } from './tariffModel.js';

export const carregarDistribuidorasResidenciais = coalesceRefresh(async () => {
  try {
    const residenciais = selectResidential(await obterTarifasResidenciais());
    if (!residenciais.length) throw new Error('A ANEEL não retornou tarifas residenciais vigentes.');
    global.cachedDistribuidoras = residenciais;
    console.log(`Cache ANEEL: ${residenciais.length} tarifas residenciais vigentes.`);
  } catch (error) {
    global.cachedDistribuidoras ??= [];
    throw error;
  }
});
