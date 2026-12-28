import express from 'express';
import mcpRoutes from './routes/mcp.routes.js';
import docsRoutes from './routes/docs.routes.js';
import municipiosRoutes from './routes/municipios.routes.js';
import identificadoresRoutes from './routes/identificadores.routes.js';
import tarifasRoutes from './routes/tarifas.routes.js';
import { refreshAdvancedTariffs, initializeAdvancedCache } from './services/advancedTariffService.js';
import distribuidorasRoutes from './routes/distribuidoras.routes.js';
import { carregarDistribuidorasResidenciais, initializeTariffCache } from './services/cacheService.js';

import { refreshFlags } from './services/flagService.js';
import { startCacheRefresh } from './services/cacheRefresh.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(docsRoutes);
app.use('/mcp', mcpRoutes);
app.use(express.json());
app.use('/distribuidoras', distribuidorasRoutes);
app.use('/tarifas', tarifasRoutes);
app.use('/municipios', municipiosRoutes);
app.use('/identificadores', identificadoresRoutes);

app.get('/carregar-cache', async (req, res) => {
  try {
    console.log('Iniciando carregamento do cache da ANEEL...');
    await carregarDistribuidorasResidenciais();
    console.log('Cache carregado com sucesso.');
    res.json({ sucesso: true, mensagem: 'Cache carregado com sucesso' });
  } catch (err) {
    console.error('Erro ao carregar cache:', err.message);
    res.status(500).json({ sucesso: false, erro: err.message });
  }
});

app.get('/', (req, res) => {
  res.send('API de Tarifas Elétricas do Brasil');
});

global.cachedDistribuidoras ??= [];
initializeTariffCache();
initializeAdvancedCache();

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  startCacheRefresh(carregarDistribuidorasResidenciais);
  startCacheRefresh(refreshFlags);
  startCacheRefresh(refreshAdvancedTariffs, { intervalMs: 24 * 60 * 60 * 1000, retryMs: 60 * 1000 });
});

