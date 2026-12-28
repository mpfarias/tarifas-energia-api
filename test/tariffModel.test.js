import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { selectResidential, officialFilters, estimateEnergy, decimal } from '../services/tariffModel.js';
import { parseFlags, flagForMonth, effectiveFlagHistory } from '../services/flagModel.js';
import flags, { announcedFlags } from '../data/bandeiras.js';
const base = { ...officialFilters, SigAgente: 'Neoenergia Brasília', NumCNPJDistribuidora: '07522669000192',
  DatInicioVigencia: '2026-10-22', DatFimVigencia: '2027-10-21', VlrTE: '380,82', VlrTUSD: '453,47' };
test('selects only current ordinary residential application tariffs', () => {
  const rows = [base, {...base, DatFimVigencia:'2026-12-18'}, {...base, DatInicioVigencia:'2026-12-20'},
    {...base,DscBaseTarifaria:'Base Econômica'}, {...base,DscUnidadeTerciaria:'kW'},
    {...base,DscDetalhe:'SCEE'}, {...base,DscSubClasse:'Baixa Renda'}, {...base,VlrTUSD:'invalid'}, base];
  assert.equal(selectResidential(rows,'2026-12-19').length,1);
  assert.equal(selectResidential([base],'2026-10-22').length,1);
  assert.equal(selectResidential([base],'2027-10-21').length,1);
  assert.equal(selectResidential([base],'2027-10-22').length,0);
  assert.throws(() => selectResidential([base,{...base,VlrTUSD:'123'}],'2026-12-19'), /Ambiguous/);
});
test('TE + TUSD + flag with no invented minimum charge', () => {
  const [row] = selectResidential([base],'2026-12-19');
  assert.equal(estimateEnergy(row,100,{valor_adicional_kwh:0}).valor_estimado,83.43);
  assert.equal(estimateEnergy(row,10,{valor_adicional_kwh:0.01885}).valor_estimado,8.53);
  assert.equal(estimateEnergy({...row,tarifa_uso_kwh:null},100,{valor_adicional_kwh:0}),null);
  assert.equal(decimal(',00'),0);
  assert.equal(decimal('55,2garbage'),null);
});
test('official flag snapshot has all months since Jan 2015 and no duplicate months', () => {
  assert.ok(flags.length>=144);
  for (let i=0;i<flags.length;i++) {
    const date = new Date(Date.UTC(2015, i, 1)).toISOString().slice(0,7);
    assert.equal(flags[i].mes,date);
    assert.ok(Number.isFinite(flags[i].valor_adicional_kwh));
  }
  assert.deepEqual(flags.find(x=>x.mes==='2025-08'),{mes:'2025-08',tipo:'vermelha',valor_adicional_kwh:0.07877,patamar:2});
  const row={DatCompetencia:'2025-08-01',NomBandeiraAcionada:'Vermelha P2',VlrAdicionalBandeira:'78,77'};
  assert.equal(parseFlags([row])[0].valor_adicional_kwh,0.07877);
  assert.throws(()=>parseFlags([row,row]),/Duplicate/);
});

test('state coverage is joined by exact ANEEL CNPJ, including multi-state distributors', () => {
  const [df] = selectResidential([base], '2026-12-20');
  assert.equal(df.estado, 'DF');
  assert.deepEqual(df.estados, ['DF']);
  assert.equal(df.referencia_estados, '2026-10');
  const [multi] = selectResidential([{...base, NumCNPJDistribuidora:'13255658000196', SigAgente:'SULGIPE'}], '2026-12-20');
  assert.equal(multi.estado, null);
  assert.deepEqual(multi.estados, ['BA','SE']);
  assert.equal(multi.referencia_estados, '2026-09');
  const [unknown] = selectResidential([{...base, NumCNPJDistribuidora:'00000000000000'}], '2026-12-20');
  assert.equal(unknown.estado, null);
  assert.deepEqual(unknown.estados, []);
  assert.equal(unknown.referencia_estados, null);
});

test('official startup snapshot is limited to current tariffs and seven days', async () => {
  const { snapshotTariffs } = await import('../services/cacheService.js');
  const capture = JSON.parse(readFileSync(new URL('../data/tarifas-residenciais-snapshot.json', import.meta.url), 'utf8'));
  const date = capture.retrieved_on;
  const shift = days => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
  const rows = snapshotTariffs(date);
  assert.ok(rows.length > 0);
  assert.equal(rows.length, capture.records.length);
  assert.ok(rows.every(row => row.inicio_vigencia <= date && row.fim_vigencia >= date));
  assert.equal(snapshotTariffs(shift(8)).length, 0);
  assert.equal(snapshotTariffs(shift(-1)).length, 0);
});

test('official January announcement bridges the datastore gap without predicting other months', () => {
  const history = flags.filter(row => row.mes <= '2026-12');
  const january = { mes: '2027-01', tipo: 'verde', valor_adicional_kwh: 0 };
  assert.deepEqual(flagForMonth(history, announcedFlags, '2027-01'), january);
  assert.deepEqual(flagForMonth(history, announcedFlags, '2026-12'), history.find(x => x.mes === '2026-12'));
  assert.equal(flagForMonth(history, announcedFlags, '2027-02'), undefined);
  assert.deepEqual(effectiveFlagHistory(history, announcedFlags, '2026-12'), history);
  assert.deepEqual(effectiveFlagHistory(history, announcedFlags, '2027-01').at(-1), january);
  const revised = { ...january, tipo: 'amarela', valor_adicional_kwh: 0.01885 };
  const updated = [...history, revised];
  assert.deepEqual(flagForMonth(updated, announcedFlags, '2027-01'), revised);
  assert.deepEqual(effectiveFlagHistory(updated, announcedFlags, '2027-01'), updated);
});
