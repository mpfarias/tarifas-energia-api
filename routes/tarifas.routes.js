import express from 'express';
import { SOURCE, getAdvancedSnapshot, getHistoricalSnapshot, parseAdvancedQuery, queryAdvancedTariffs } from '../services/advancedTariffService.js';

import { parseHistoricalQuery, queryHistoricalTariffs } from '../services/historicalTariffModel.js';
import { parseComparisonQuery, queryTariffComparison } from '../services/tariffComparisonModel.js';
import { parseWhiteTariffQuery, simulateWhiteTariff } from '../services/whiteTariffModel.js';
import { parseTariffBatch, queryTariffBatch } from '../services/tariffBatchModel.js';
import { parseEvolutionQuery, queryTariffEvolution } from '../services/tariffEvolutionModel.js';

import { parseEquipmentQuery, estimateEquipmentConsumption } from '../services/equipmentConsumptionModel.js';

import { parseMonthlyConsumptionQuery, projectMonthlyConsumption } from '../services/monthlyConsumptionModel.js';

import flags, { announcedFlags } from '../data/bandeiras.js';
import { parseDetailedResidentialQuery, estimateDetailedResidential } from '../services/detailedResidentialModel.js';

import {parseEnergySavings,simulateEnergySavings} from '../services/energySavingsModel.js';

import {parseEquipmentProfile,estimateEquipmentProfile} from '../services/equipmentProfileModel.js';

import {parseEnergyMeasurements,analyzeEnergyMeasurements} from '../services/energyMeasurementsModel.js';

export function createTarifasRouter(getSnapshot = getAdvancedSnapshot, getHistory = getHistoricalSnapshot, getFlags = () => ({history:flags,announcements:announcedFlags})) {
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
  router.get('/historico',(req,res)=>{
    let options;
    try { options=parseHistoricalQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=queryHistoricalTariffs(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  });
  router.get('/evolucao',(req,res)=>{
    let options;
    try { options=parseEvolutionQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=queryTariffEvolution(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  });
  router.get('/comparacao',(req,res)=>{
    let options;
    try { options=parseComparisonQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=queryTariffComparison(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  });
  router.get('/simulacao/branca',(req,res)=>{
    let options;
    try { options=parseWhiteTariffQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=simulateWhiteTariff(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  });
  router.get('/consumo/equipamento',(req,res)=>{
    let options;
    try { options=parseEquipmentQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=estimateEquipmentConsumption(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  });
  router.get('/consumo/projecao',(req,res)=>{
    let options;
    try { options=parseMonthlyConsumptionQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=projectMonthlyConsumption(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  });
  router.get('/consumo/residencial',(req,res)=>{
    let options;
    try { options=parseDetailedResidentialQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const {history,announcements}=getFlags();
    const result=estimateDetailedResidential(snapshot,options,SOURCE,history,announcements);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  });
  for(const [path,requireInvestment] of [['/simulacao/economia',false],['/simulacao/retorno',true]]){
    router.post(path,(req,res)=>{
      if(!req.is('application/json'))return res.status(415).json({sucesso:false,erro:'Use Content-Type: application/json.'});
      if(Object.keys(req.query).length)return res.status(400).json({sucesso:false,erro:'Informe as consultas somente no corpo JSON.'});
      let options;
      try{
        if(!requireInvestment&&req.body&&Object.hasOwn(req.body,'investimento_reais'))throw new Error('Use /simulacao/retorno para informar investimento_reais.');
        options=parseEnergySavings(req.body,undefined,requireInvestment);
      }catch(error){return res.status(400).json({sucesso:false,erro:error.message});}
      const snapshot=getHistory(),{history,announcements}=getFlags();
      const result=simulateEnergySavings(snapshot,options,SOURCE,history,announcements);
      if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
      return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
    });
  }
  router.post('/consumo/equipamentos',(req,res)=>{
    if(!req.is('application/json'))return res.status(415).json({sucesso:false,erro:'Use Content-Type: application/json.'});
    if(Object.keys(req.query).length)return res.status(400).json({sucesso:false,erro:'Informe as consultas somente no corpo JSON.'});
    let options;
    try{options=parseEquipmentProfile(req.body);}
    catch(error){return res.status(400).json({sucesso:false,erro:error.message});}
    const snapshot=getHistory(),{history,announcements}=getFlags();
    const result=estimateEquipmentProfile(snapshot,options,SOURCE,history,announcements);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  });
  router.post('/consumo/medicoes',(req,res)=>{
    res.set('Cache-Control','no-store');
    if(!req.is('application/json'))return res.status(415).json({sucesso:false,erro:'Use Content-Type: application/json.'});
    if(Object.keys(req.query).length)return res.status(400).json({sucesso:false,erro:'Informe as consultas somente no corpo JSON.'});
    let options;
    try{options=parseEnergyMeasurements(req.body);}
    catch(error){return res.status(400).json({sucesso:false,erro:error.message});}
    const snapshot=getHistory(),{history,announcements}=getFlags();
    const result=analyzeEnergyMeasurements(snapshot,options,SOURCE,history,announcements);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  });
  router.post('/lote',(req,res)=>{
    if(!req.is('application/json'))return res.status(415).json({sucesso:false,erro:'Use Content-Type: application/json.'});
    if(Object.keys(req.query).length)return res.status(400).json({sucesso:false,erro:'Informe as consultas somente no corpo JSON.'});
    let options;
    try { options=parseTariffBatch(req.body); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=queryTariffBatch(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  });
  return router;
}
export default createTarifasRouter();
