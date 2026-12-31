import express from 'express';
import { createResidentialCacheGuard } from '../middleware/residentialCacheGuard.js';
import {
    listarDistribuidoras,
    buscarDistribuidora,
    projetarConsumo,
    listarSlugsDistribuidoras,
    listarDistribuidorasCache,
    obterBandeiraAtual,
    listarHistoricoBandeiras,
    obterCSVdaANEEL,
    buscarDistribuidorasPorNome,
    statusDistribuidoras,
    listarSelecionaveis,
    listarPorEstado
} from '../controllers/distribuidoras.controller.js';

export function createDistribuidorasRouter(getSnapshot) {
  const router = express.Router();

  router.use(createResidentialCacheGuard(getSnapshot));

  // ROTAS FIXAS PRIMEIRO
  router.get('/status', statusDistribuidoras);

  router.get('/buscar', buscarDistribuidorasPorNome);
  router.get('/cache', listarDistribuidorasCache);
  router.get('/atualizar/csv-url', obterCSVdaANEEL);
  router.get('/bandeira/atual', obterBandeiraAtual);
  router.get('/bandeira/historico', listarHistoricoBandeiras);
  router.get('/slugs', listarSlugsDistribuidoras);
  router.get('/selecionaveis', listarSelecionaveis);
  router.get('/estado/:uf', listarPorEstado);

  router.post('/projecao', projetarConsumo);

  // POR ÚLTIMO: rota dinâmica que captura qualquer slug
  router.get('/:slug', buscarDistribuidora);

  // Apenas usada se quiser manter o JSON fixo
  router.get('/', listarDistribuidoras);

  return router;
}
