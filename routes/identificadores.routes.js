import express from 'express';
import { createIdentifiersController } from '../controllers/identificadores.controller.js';
export function createIdentifiersRouter(getAdvanced,getResidential) {
  const router=express.Router();
  router.get('/distribuidoras',createIdentifiersController(getAdvanced,getResidential));
  return router;
}
export default createIdentifiersRouter();
