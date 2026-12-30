import express from 'express';
import { enforceHttpContract, notFound, handleHttpError } from './middleware/httpContract.js';
import { createMcpRouter } from './routes/mcp.routes.js';
import { securityHeaders, createRestProtection, restCors } from './middleware/requestSecurity.js';
import docsRoutes from './routes/docs.routes.js';
import municipiosRoutes from './routes/municipios.routes.js';
import identificadoresRoutes from './routes/identificadores.routes.js';
import tarifasRoutes from './routes/tarifas.routes.js';
import distribuidorasRoutes from './routes/distribuidoras.routes.js';

// HTTP composition only: no scheduled jobs or upstream downloads.
export function createApp({restBudget,mcpBudget}={}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);

  // Retire the legacy public trigger before parsing any request body.
  // No HTTP method, query or header can request a cache refresh.
  app.all('/carregar-cache', (req, res) => {
    res.set('Cache-Control', 'no-store').status(410).json({
      sucesso: false,
      erro: 'Rota descontinuada. O cache é atualizado automaticamente. Consulte /distribuidoras/status.'
    });
  });

  // MCP retains its own JSON-RPC protocol handling.
  app.use('/mcp', createMcpRouter({},mcpBudget));
  app.use(restCors);
  app.use(createRestProtection(restBudget));
  app.use(enforceHttpContract);
  app.use(docsRoutes);
  app.use(express.json());
  app.use('/distribuidoras', distribuidorasRoutes);
  app.use('/tarifas', tarifasRoutes);
  app.use('/municipios', municipiosRoutes);
  app.use('/identificadores', identificadoresRoutes);
  app.get('/', (req, res) => res.send('API de Tarifas Elétricas do Brasil'));
  app.use(notFound);
  app.use(handleHttpError);
  return app;
}
