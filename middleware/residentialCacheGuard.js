import { getResidentialSnapshot } from '../services/cacheService.js';

// The health, flags and CSV metadata routes do not require a loaded tariff cache.
export function createResidentialCacheGuard(getSnapshot = getResidentialSnapshot) {
    return (req, res, next) => {
        if (['/status', '/bandeira/atual', '/bandeira/historico', '/atualizar/csv-url'].includes(req.path.toLowerCase().replace(/\/$/, ''))) return next();
        const snapshot = getSnapshot();
        if (!snapshot.rows.length) {
            res.set('Retry-After', '60');
            return res.status(503).json({ sucesso: false, erro: 'Tarifas vigentes temporariamente indisponíveis.' });
        }
        // The handler and response headers use the exact same capture.
        res.locals.residentialSnapshot = snapshot;
        if (snapshot.source) {
            res.set('X-Tariff-Source', snapshot.source.type);
            res.set('X-Tariff-Data-Date', snapshot.source.date);
        }
        next();
    };
}
