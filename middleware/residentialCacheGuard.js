import { isCurrent, saoPauloDate } from '../domain/tariffModel.js';

// The health, flags and CSV metadata routes do not require a loaded tariff cache.
export function requireResidentialCache(req, res, next) {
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
}
