import express from 'express';
import { getAdvancedSnapshot, parseAdvancedQuery, queryAdvancedTariffs } from '../services/advancedTariffService.js';

export function createTarifasRouter(getSnapshot = getAdvancedSnapshot) {
  const router = express.Router();
  router.get('/filtro', (req,res) => {
    let options;
    try { options = parseAdvancedQuery(req.query); }
    catch (error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot = getSnapshot();
    const result = queryAdvancedTariffs(snapshot, options);
    if (!result) return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Tarifas vigentes temporariamente indisponíveis.'});
    res.set('X-Tariff-Source',snapshot.source ?? 'aneel-csv');
    res.set('X-Tariff-Data-Date',result.fonte.data_coleta);
    return res.json(result);
  });
  return router;
}
export default createTarifasRouter();
