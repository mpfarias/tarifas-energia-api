import express from 'express';
import { requireResidentialCache } from '../middleware/residentialCacheGuard.js';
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

const router = express.Router();

router.use(requireResidentialCache);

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

export default router;
