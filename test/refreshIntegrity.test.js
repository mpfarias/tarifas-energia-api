import {test} from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import flags from '../data/bandeiras.js';
import {officialFilters, saoPauloDate} from '../domain/tariffModel.js';

// Isolated test worker: intercept the private ANEEL client before its module
// is imported. No live network or changes to the application code are needed.
let response, calls = 0;
const create = axios.create;
axios.create = () => ({get: async (url, options) => {
  calls++;
  assert.equal(url, 'https://dadosabertos.aneel.gov.br/api/3/action/datastore_search');
  const records = await response(options.params);
  return {data:{success:true,result:{records,total:records.length}}};
}});
const {refreshFlags} = await import('../services/flagService.js');
const {carregarDistribuidorasResidenciais, initializeTariffCache, snapshotTariffs} = await import('../services/cacheService.js');
axios.create = create;

const names = {verde:'Verde',amarela:'Amarela',escassez_hidrica:'Escassez Hídrica'};
const officialFlags = rows => rows.map((row,i) => ({_id:i+1,DatCompetencia:`${row.mes}-01`,
  NomBandeiraAcionada:row.tipo==='vermelha'?`Vermelha P${row.patamar}`:names[row.tipo],
  VlrAdicionalBandeira:row.valor_adicional_kwh*1000}));

test('flag refresh is coalesced, complete, atomic, and retried after rejected or unavailable source', async () => {
  const before = structuredClone(flags);
  const oldCalls = calls;
  try {
    const revised = structuredClone(before);
    revised[0]={...revised[0],valor_adicional_kwh:0.042};
    response = async p => {assert.equal(p.resource_id,'0591b8f6-fe54-437b-b72b-1aa2efd46e42');return officialFlags(revised);};
    await Promise.all([refreshFlags(), refreshFlags()]);
    assert.equal(calls-oldCalls,1);
    assert.deepEqual(flags,revised);
    for (const invalid of [officialFlags(revised.slice(1)),[...officialFlags(revised),{_id:revised.length+1,DatCompetencia:'invalid'}]]) {
      response=async()=>invalid;
      await assert.rejects(refreshFlags());
      assert.deepEqual(flags,revised);
    }
    response=async()=>{throw new Error('offline');};
    await assert.rejects(refreshFlags(),/offline/);
    assert.deepEqual(flags,revised);
    response=async()=>officialFlags(before);
    await refreshFlags();
    assert.deepEqual(flags,before);
  } finally {flags.splice(0,flags.length,...before);}
});

test('residential cache retains valid records and provenance on failed refresh and accepts valid retry',async()=>{
  const old=global.cachedDistribuidoras,source=global.tariffCacheSource;
  const today=saoPauloDate();
  const row={...officialFilters,_id:1,SigAgente:'Fixture',NumCNPJDistribuidora:'07522669000192',DatInicioVigencia:today,DatFimVigencia:today,VlrTE:300,VlrTUSD:400};
  try {
    global.cachedDistribuidoras=[];
    initializeTariffCache();
    assert.deepEqual(global.cachedDistribuidoras,snapshotTariffs());
    if(global.cachedDistribuidoras.length) assert.equal(global.tariffCacheSource.type,'aneel-snapshot');
    response=async p=>{assert.equal(p.resource_id,'fcf2906c-7c32-4b9b-a637-054e7a5234f4');return [row];};
    const oldCalls=calls;
    await Promise.all([carregarDistribuidorasResidenciais(),carregarDistribuidorasResidenciais()]);
    assert.equal(calls-oldCalls,1);
    const current=global.cachedDistribuidoras, provenance=global.tariffCacheSource;
    assert.equal(current.length,1);
    assert.equal(current[0].tarifa_energia_kwh,0.3);
    assert.equal(current[0].tarifa_uso_kwh,0.4);
    assert.deepEqual(provenance,{type:'aneel-live',date:today});
    initializeTariffCache();
    assert.equal(global.cachedDistribuidoras,current);
    for(const invalid of [[],[{...row,VlrTE:'invalid'}]]){
      response=async()=>invalid;
      await assert.rejects(carregarDistribuidorasResidenciais());
      assert.equal(global.cachedDistribuidoras,current);
      assert.equal(global.tariffCacheSource,provenance);
    }
    response=async()=>{throw new Error('offline');};
    await assert.rejects(carregarDistribuidorasResidenciais(),/offline/);
    assert.equal(global.cachedDistribuidoras,current);
    response=async()=>[{...row,VlrTE:310}];
    await carregarDistribuidorasResidenciais();
    assert.equal(global.cachedDistribuidoras[0].tarifa_energia_kwh,0.31);
  } finally {global.cachedDistribuidoras=old;global.tariffCacheSource=source;}
});
