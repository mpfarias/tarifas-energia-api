import {getAdvancedSnapshot,getHistoricalSnapshot} from './advancedTariffService.js';
import {SOURCE} from '../domain/aneelSource.js';
import {saoPauloDate} from '../domain/tariffModel.js';
import {parseAdvancedQuery,queryAdvancedTariffs} from '../domain/advancedTariffModel.js';
import {parseHistoricalQuery,queryHistoricalTariffs} from '../domain/historicalTariffModel.js';
import {parseEvolutionQuery,queryTariffEvolution} from '../domain/tariffEvolutionModel.js';
import {parseComparisonQuery,queryTariffComparison} from '../domain/tariffComparisonModel.js';
import {parseWhiteTariffQuery,simulateWhiteTariff} from '../domain/whiteTariffModel.js';
import {parseTariffBatch,queryTariffBatch} from '../domain/tariffBatchModel.js';
import {parseEquipmentQuery,estimateEquipmentConsumption} from '../domain/equipmentConsumptionModel.js';
import {parseMonthlyConsumptionQuery,projectMonthlyConsumption} from '../domain/monthlyConsumptionModel.js';
import {parseDetailedResidentialQuery,estimateDetailedResidential} from '../domain/detailedResidentialModel.js';
import {parseEnergySavings,simulateEnergySavings} from '../domain/energySavingsModel.js';
import {parseEquipmentProfile,estimateEquipmentProfile} from '../domain/equipmentProfileModel.js';
import {parseEnergyMeasurements,analyzeEnergyMeasurements} from '../domain/energyMeasurementsModel.js';
import flags,{announcedFlags} from '../data/bandeiras.js';

// Application orchestration only. Adapters normalize transport inputs and
// translate these outcomes into their existing HTTP or MCP envelopes.
export function createTariffOperations({
  getAdvanced=getAdvancedSnapshot,
  getHistory=getHistoricalSnapshot,
  getFlags=()=>({history:flags,announcements:announcedFlags}),
  getToday=saoPauloDate
}={}){
  const operation=(parse,run,readSnapshot)=>input=>{
    const today=getToday();
    let options;
    try{options=parse(input,today);}
    catch(error){return {kind:'invalid',message:error.message};}
    const snapshot=readSnapshot();
    const result=run(snapshot,options,today);
    if(!result)return {kind:'unavailable'};
    return {kind:'ok',result,source:snapshot.source??'aneel-csv',date:snapshot.date};
  };
  const historical=(parse,run)=>operation(parse,(s,o,t)=>run(s,o,SOURCE,t),getHistory);
  const withFlags=(parse,run)=>operation(parse,(s,o,t)=>{
    const {history,announcements}=getFlags();
    return run(s,o,SOURCE,history,announcements,t);
  },getHistory);
  const savings=withFlags(parseEnergySavings,simulateEnergySavings);
  return {
    filter:operation(parseAdvancedQuery,queryAdvancedTariffs,getAdvanced),
    history:historical(parseHistoricalQuery,queryHistoricalTariffs),
    evolution:historical(parseEvolutionQuery,queryTariffEvolution),
    comparison:historical(parseComparisonQuery,queryTariffComparison),
    whiteTariff:historical(parseWhiteTariffQuery,simulateWhiteTariff),
    equipment:historical(parseEquipmentQuery,estimateEquipmentConsumption),
    projection:historical(parseMonthlyConsumptionQuery,projectMonthlyConsumption),
    residential:withFlags(parseDetailedResidentialQuery,estimateDetailedResidential),
    savings,
    payback:withFlags((input,today)=>parseEnergySavings(input,today,true),simulateEnergySavings),
    equipmentProfile:withFlags(parseEquipmentProfile,estimateEquipmentProfile),
    measurements:withFlags(parseEnergyMeasurements,analyzeEnergyMeasurements),
    batch:historical(parseTariffBatch,queryTariffBatch)
  };
}
