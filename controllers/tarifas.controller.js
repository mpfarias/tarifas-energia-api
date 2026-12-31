import { getAdvancedSnapshot, getHistoricalSnapshot } from '../services/advancedTariffService.js';
import { SOURCE } from '../domain/aneelSource.js';
import { parseAdvancedQuery, queryAdvancedTariffs } from '../domain/advancedTariffModel.js';

import { parseHistoricalQuery, queryHistoricalTariffs } from '../domain/historicalTariffModel.js';
import { parseComparisonQuery, queryTariffComparison } from '../domain/tariffComparisonModel.js';
import { parseWhiteTariffQuery, simulateWhiteTariff } from '../domain/whiteTariffModel.js';
import { parseTariffBatch, queryTariffBatch } from '../domain/tariffBatchModel.js';
import { parseEvolutionQuery, queryTariffEvolution } from '../domain/tariffEvolutionModel.js';

import { parseEquipmentQuery, estimateEquipmentConsumption } from '../domain/equipmentConsumptionModel.js';

import { parseMonthlyConsumptionQuery, projectMonthlyConsumption } from '../domain/monthlyConsumptionModel.js';

import flags, { announcedFlags } from '../data/bandeiras.js';
import { parseDetailedResidentialQuery, estimateDetailedResidential } from '../domain/detailedResidentialModel.js';

import {parseEnergySavings,simulateEnergySavings} from '../domain/energySavingsModel.js';

import {parseEquipmentProfile,estimateEquipmentProfile} from '../domain/equipmentProfileModel.js';

import {parseEnergyMeasurements,analyzeEnergyMeasurements} from '../domain/energyMeasurementsModel.js';

export function createTariffController(getSnapshot = getAdvancedSnapshot, getHistory = getHistoricalSnapshot, getFlags = () => ({history:flags,announcements:announcedFlags})) {
  const handlers = {};
  handlers.filter = (req,res) => {
    let options;
    try { options = parseAdvancedQuery(req.query); }
    catch (error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot = getSnapshot();
    const result = queryAdvancedTariffs(snapshot, options);
    if (!result) return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Tarifas vigentes temporariamente indisponíveis.'});
    res.set('X-Tariff-Source',snapshot.source ?? 'aneel-csv');
    res.set('X-Tariff-Data-Date',result.fonte.data_coleta);
    return res.json(result);
  };
  handlers.history = (req,res) => {
    let options;
    try { options=parseHistoricalQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=queryHistoricalTariffs(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  };
  handlers.evolution = (req,res) => {
    let options;
    try { options=parseEvolutionQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=queryTariffEvolution(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  };
  handlers.comparison = (req,res) => {
    let options;
    try { options=parseComparisonQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=queryTariffComparison(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  };
  handlers.whiteTariff = (req,res) => {
    let options;
    try { options=parseWhiteTariffQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=simulateWhiteTariff(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  };
  handlers.equipment = (req,res) => {
    let options;
    try { options=parseEquipmentQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=estimateEquipmentConsumption(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  };
  handlers.projection = (req,res) => {
    let options;
    try { options=parseMonthlyConsumptionQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=projectMonthlyConsumption(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  };
  handlers.residential = (req,res) => {
    let options;
    try { options=parseDetailedResidentialQuery(req.query); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const {history,announcements}=getFlags();
    const result=estimateDetailedResidential(snapshot,options,SOURCE,history,announcements);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  };
  const savings = requireInvestment => (req,res) => {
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
  };
  handlers.savings = savings(false);
  handlers.payback = savings(true);
  handlers.equipmentProfile = (req,res) => {
    if(!req.is('application/json'))return res.status(415).json({sucesso:false,erro:'Use Content-Type: application/json.'});
    if(Object.keys(req.query).length)return res.status(400).json({sucesso:false,erro:'Informe as consultas somente no corpo JSON.'});
    let options;
    try{options=parseEquipmentProfile(req.body);}
    catch(error){return res.status(400).json({sucesso:false,erro:error.message});}
    const snapshot=getHistory(),{history,announcements}=getFlags();
    const result=estimateEquipmentProfile(snapshot,options,SOURCE,history,announcements);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  };
  handlers.measurements = (req,res) => {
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
  };
  handlers.batch = (req,res) => {
    if(!req.is('application/json'))return res.status(415).json({sucesso:false,erro:'Use Content-Type: application/json.'});
    if(Object.keys(req.query).length)return res.status(400).json({sucesso:false,erro:'Informe as consultas somente no corpo JSON.'});
    let options;
    try { options=parseTariffBatch(req.body); }
    catch(error) { return res.status(400).json({sucesso:false,erro:error.message}); }
    const snapshot=getHistory();
    const result=queryTariffBatch(snapshot,options,SOURCE);
    if(!result)return res.set('Retry-After','60').status(503).json({sucesso:false,erro:'Histórico tarifário temporariamente indisponível.'});
    return res.set('X-Tariff-Source',snapshot.source??'aneel-csv').set('X-Tariff-Data-Date',snapshot.date).json(result);
  };
  return handlers;
}
