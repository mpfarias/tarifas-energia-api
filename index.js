import { createApp } from './app.js';
import { refreshAdvancedTariffs, initializeAdvancedCache } from './services/advancedTariffService.js';
import { carregarDistribuidorasResidenciais, initializeTariffCache } from './services/cacheService.js';
import { refreshFlags } from './services/flagService.js';
import { startCacheRefresh } from './services/cacheRefresh.js';

const app = createApp();
const PORT = process.env.PORT || 3000;

global.cachedDistribuidoras ??= [];
initializeTariffCache();
initializeAdvancedCache();

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  startCacheRefresh(carregarDistribuidorasResidenciais);
  startCacheRefresh(refreshFlags);
  startCacheRefresh(refreshAdvancedTariffs, { intervalMs: 24 * 60 * 60 * 1000, retryMs: 60 * 1000 });
});

