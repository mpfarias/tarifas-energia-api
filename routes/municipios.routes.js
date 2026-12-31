import express from 'express';
import { listarMunicipioDistribuidoras } from '../controllers/municipios.controller.js';
const router=express.Router();
router.get('/:codigoIbge/distribuidoras',listarMunicipioDistribuidoras);
export default router;
