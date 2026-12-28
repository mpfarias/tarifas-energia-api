import express from 'express';
import { readFileSync } from 'node:fs';
import { getAdvancedSnapshot } from '../services/advancedTariffService.js';
import { parseIdentifier, resolveDistributor } from '../services/distributorIdentity.js';

const indger = JSON.parse(readFileSync(new URL('../data/municipios-distribuidoras.json',import.meta.url),'utf8'));
const getLegacy = () => ({date:global.tariffCacheSource?.date,rows:global.cachedDistribuidoras??[]});
export function createIdentifiersRouter(getAdvanced=getAdvancedSnapshot,getResidential=getLegacy) {
  const router=express.Router();
  router.get('/distribuidoras',(req,res)=>{
    let identifier;
    try { identifier=parseIdentifier(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getAdvanced();
    const {status,body}=resolveDistributor(indger,snapshot,getResidential(),identifier);
    if(status===503)res.set('Retry-After','60');
    else res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date);
    return res.status(status).json(body);
  });
  return router;
}
export default createIdentifiersRouter();
