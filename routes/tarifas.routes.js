import express from 'express';
import { createTariffController } from '../controllers/tarifas.controller.js';

export function createTarifasRouter(getSnapshot, getHistory, getFlags) {
  const router = express.Router();
  const handlers = createTariffController(getSnapshot, getHistory, getFlags);
  router.get('/filtro', handlers.filter);
  router.get('/historico', handlers.history);
  router.get('/evolucao', handlers.evolution);
  router.get('/comparacao', handlers.comparison);
  router.get('/simulacao/branca', handlers.whiteTariff);
  router.get('/consumo/equipamento', handlers.equipment);
  router.get('/consumo/projecao', handlers.projection);
  router.get('/consumo/residencial', handlers.residential);
  router.post('/simulacao/economia', handlers.savings);
  router.post('/simulacao/retorno', handlers.payback);
  router.post('/consumo/equipamentos', handlers.equipmentProfile);
  router.post('/consumo/medicoes', handlers.measurements);
  router.post('/lote', handlers.batch);
  return router;
}
export default createTarifasRouter();
