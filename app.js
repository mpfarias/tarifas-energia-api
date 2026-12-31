import express from 'express';
import {createServer} from 'node:http';
import { enforceHttpContract, notFound, handleHttpError } from './middleware/httpContract.js';
import { createMcpRouter } from './routes/mcp.routes.js';
import { securityHeaders, createRestProtection, restCors } from './middleware/requestSecurity.js';
import {createDocsRouter} from './routes/docs.routes.js';
import municipiosRoutes from './routes/municipios.routes.js';
import {createIdentifiersRouter} from './routes/identificadores.routes.js';
import tarifasRoutes from './routes/tarifas.routes.js';
import {createDistribuidorasRouter} from './routes/distribuidoras.routes.js';

// HTTP composition only: no scheduled jobs or upstream downloads.
export function createApp({restBudget,mcpBudget,docsBudget,onThrottle,getResidentialSnapshot}={}) {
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
  app.use('/mcp', createMcpRouter({},mcpBudget,onThrottle));
  app.use(restCors);
  app.use(createRestProtection(restBudget,onThrottle));
  app.use(enforceHttpContract);
  app.use(createDocsRouter(docsBudget,onThrottle));
  app.use((req,res,next)=>{if(req.method==='POST')res.set('Cache-Control','no-store');next();});
  app.use(express.json());
  app.use('/distribuidoras', createDistribuidorasRouter(getResidentialSnapshot));
  app.use('/tarifas', tarifasRoutes);
  app.use('/municipios', municipiosRoutes);
  app.use('/identificadores', createIdentifiersRouter(undefined,getResidentialSnapshot));
  app.get('/', (req, res) => res.send('API de Tarifas Elétricas do Brasil'));
  app.use(notFound);
  app.use(handleHttpError);
  return app;
}


// Bound the time spent receiving headers and bodies. Node handles transport
// timeouts before Express, so these 408 responses are not REST JSON errors.
export function createApiServer(app, options={}){
  return createServer({headersTimeout:10000,requestTimeout:30000,connectionsCheckingInterval:1000,...options},app);
}
