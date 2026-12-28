import { decimal } from './tariffModel.js';
const types = {
  'Verde': ['verde'], 'Amarela': ['amarela'], 'Vermelha P1': ['vermelha', 1],
  'Vermelha P2': ['vermelha', 2], 'Escassez Hídrica': ['escassez_hidrica'],
};
export function parseFlags(rows) {
  const result = new Map();
  for (const row of rows) {
    const month = row.DatCompetencia;
    const type = types[row.NomBandeiraAcionada];
    const rate = decimal(row.VlrAdicionalBandeira);
    if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(month) || !type || rate === null || rate < 0 ||
        (type[0] === 'verde' && rate !== 0)) throw new Error('Invalid official tariff flag');
    const value = { mes: month.slice(0, 7), tipo: type[0], valor_adicional_kwh: Number((rate / 1000).toFixed(5)) };
    if (type[1]) value.patamar = type[1];
    if (result.has(value.mes)) throw new Error('Duplicate flag month');
    result.set(value.mes, value);
  }
  return [...result.values()].sort((a,b) => a.mes.localeCompare(b.mes));
}

// An explicitly announced month is an exact fallback, never a forecast.
// Keep future announcements outside historical responses until effective.
export function flagForMonth(history, announcements, month) {
  return history.find(row => row.mes === month) ?? announcements.find(row => row.mes === month);
}
export function effectiveFlagHistory(history, announcements, month) {
  return [...history, ...announcements.filter(row => row.mes <= month &&
    !history.some(existing => existing.mes === row.mes))]
    .sort((a, b) => a.mes.localeCompare(b.mes));
}
