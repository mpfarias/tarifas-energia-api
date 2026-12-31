import { createApp, createApiServer } from './app.js';
import { createSecurityCounters } from './middleware/requestSecurity.js';
import { refreshAdvancedTariffs, initializeAdvancedCache } from './services/advancedTariffService.js';
import { carregarDistribuidorasResidenciais, initializeTariffCache } from './services/cacheService.js';
import { refreshFlags } from './services/flagService.js';
import { startCacheRefresh } from './services/cacheRefresh.js';

const counters=createSecurityCounters();
const app = createApp({onThrottle:counters.record});
const server=createApiServer(app);
const PORT = process.env.PORT || 3000;

global.cachedDistribuidoras ??= [];
initializeTariffCache();
initializeAdvancedCache();

server.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  setInterval(()=>{
    const counts=counters.drain();
    if(counts.rest||counts.mcp||counts.docs)console.warn(JSON.stringify({event:'api_capacity_rejections',interval_seconds:60,...counts}));
  },60000).unref();
  startCacheRefresh(carregarDistribuidorasResidenciais);
  startCacheRefresh(refreshFlags);
  startCacheRefresh(refreshAdvancedTariffs, { intervalMs: 24 * 60 * 60 * 1000, retryMs: 60 * 1000 });
});

