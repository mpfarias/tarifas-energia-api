import { readFileSync } from 'node:fs';
import { lookupMunicipality } from '../domain/municipalityModel.js';
const snapshot=JSON.parse(readFileSync(new URL('../data/municipios-distribuidoras.json',import.meta.url),'utf8'));
export function listarMunicipioDistribuidoras(req,res){
  const {status,body}=lookupMunicipality(snapshot,req.params.codigoIbge);
  return res.status(status).json(body);
}
