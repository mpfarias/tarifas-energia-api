import express from 'express';
import { readFileSync } from 'node:fs';
import { lookupMunicipality } from '../services/municipalityModel.js';
const snapshot=JSON.parse(readFileSync(new URL('../data/municipios-distribuidoras.json',import.meta.url),'utf8'));
const router=express.Router();
router.get('/:codigoIbge/distribuidoras',(req,res)=>{
  const {status,body}=lookupMunicipality(snapshot,req.params.codigoIbge);
  return res.status(status).json(body);
});
export default router;
