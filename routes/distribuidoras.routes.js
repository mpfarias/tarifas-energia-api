import express from 'express';
import metadata from '../package.json' with { type: 'json' };
import { isCurrent, saoPauloDate } from '../services/tariffModel.js';
import {
    listarDistribuidoras,
    buscarDistribuidora,
    projetarConsumo,
    listarSlugsDistribuidoras,
    listarDistribuidorasCache,
    listarDistribuidorasDinamico,
    obterBandeiraAtual,
    listarHistoricoBandeiras,
    obterCSVdaANEEL,
    buscarDistribuidorasPorNome
} from '../controllers/distribuidoras.controller.js';

const router = express.Router();

// The health, flags and CSV metadata routes do not require a loaded tariff cache.
router.use((req, res, next) => {
    if (['/status', '/bandeira/atual', '/bandeira/historico', '/atualizar/csv-url'].includes(req.path.toLowerCase().replace(/\/$/, ''))) return next();
    const source = global.tariffCacheSource;
    if (source) {
        const age = (Date.parse(saoPauloDate()) - Date.parse(source.date)) / 86400000;
        if (!Number.isFinite(age) || age < 0 || age > 7) global.cachedDistribuidoras = [];
        else global.cachedDistribuidoras = (global.cachedDistribuidoras || []).filter(row => isCurrent(row));
    }
    if (!global.cachedDistribuidoras?.length) {
        res.set('Retry-After', '60');
        return res.status(503).json({ sucesso: false, erro: 'Tarifas vigentes temporariamente indisponíveis.' });
    }
    if (source) {
        res.set('X-Tariff-Source', source.type);
        res.set('X-Tariff-Data-Date', source.date);
    }
    next();
});

// ROTAS FIXAS PRIMEIRO
router.get('/status', (req, res) => {
    res.json({ sucesso: true, dados: { status: 'ok', versao: metadata.version } });
});

router.get('/buscar', buscarDistribuidorasPorNome);
router.get('/cache', listarDistribuidorasCache);
//router.get('/dinamico', listarDistribuidorasDinamico);
router.get('/atualizar/csv-url', obterCSVdaANEEL);
router.get('/bandeira/atual', obterBandeiraAtual);
router.get('/bandeira/historico', listarHistoricoBandeiras);
router.get('/slugs', listarSlugsDistribuidoras);
router.get('/selecionaveis', (req, res) => {
    const lista = (global.cachedDistribuidoras || []).map(d => ({
        nome: d.distribuidora,
        slug: d.slug
    }));
    res.json({ sucesso: true, dados: lista.sort((a, b) => a.nome.localeCompare(b.nome)) });
});
router.get('/estado/:uf', (req, res) => {
    const uf = req.params.uf.toUpperCase();

    const resultado = (global.cachedDistribuidoras || []).filter(d => Array.isArray(d.estados) ? d.estados.includes(uf) : d.estado?.toUpperCase() === uf);
    if (!resultado.length) {
        return res.status(404).json({ sucesso: false, erro: 'Nenhuma distribuidora encontrada para esse estado.' });
    }

    res.json({ sucesso: true, dados: resultado });
});

router.post('/projecao', projetarConsumo);

// POR ÚLTIMO: rota dinâmica que captura qualquer slug
router.get('/:slug', buscarDistribuidora);

// Apenas usada se quiser manter o JSON fixo
router.get('/', listarDistribuidoras);

export default router;
