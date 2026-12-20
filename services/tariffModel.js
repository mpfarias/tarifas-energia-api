import { readFileSync } from 'node:fs';
const coverage = JSON.parse(readFileSync(new URL('../data/distribuidoras-uf.json', import.meta.url), 'utf8')).distribuidoras;

// ANEEL data dictionary and live dataset (tarifas-homologadas-distribuidoras).
export const officialFilters = {
  DscClasse: 'Residencial', DscSubGrupo: 'B1', DscModalidadeTarifaria: 'Convencional',
  DscBaseTarifaria: 'Tarifa de Aplicação', DscSubClasse: 'Residencial',
  DscDetalhe: 'Não se aplica', DscUnidadeTerciaria: 'MWh',
  NomPostoTarifario: 'Não se aplica', SigAgenteAcessante: 'Não se aplica',
};

export function saoPauloDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}
export function decimal(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !/^-?(?:\d+(?:[,.]\d+)?|[,.]\d+)$/.test(value.trim())) return null;
  const n = Number(value.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function dateValid(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
export function isCurrent(row, today = saoPauloDate()) {
  return dateValid(row.inicio_vigencia) && dateValid(row.fim_vigencia)
    && row.inicio_vigencia <= today && today <= row.fim_vigencia;
}
export function selectResidential(rows, today = saoPauloDate()) {
  const bySlug = new Map();
  for (const row of rows) {
    if (!Object.entries(officialFilters).every(([key, val]) => row[key] === val)) continue;
    const te = decimal(row.VlrTE), tusd = decimal(row.VlrTUSD);
    if (te === null || tusd === null || te < 0 || tusd < 0 || !row.SigAgente
      || !/^\d{14}$/.test(row.NumCNPJDistribuidora)) continue;
    const location = coverage[row.NumCNPJDistribuidora];
    const states = location?.estados ?? [];
    const mapped = {
      distribuidora: row.SigAgente,
      slug: row.SigAgente.toLowerCase().replace(/\s+/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
      estado: states.length === 1 ? states[0] : null, estados: states,
      referencia_estados: location?.competencia ?? null, cnpj: row.NumCNPJDistribuidora,
      tarifa_energia_kwh: Number((te / 1000).toFixed(5)), tarifa_uso_kwh: Number((tusd / 1000).toFixed(5)),
      modalidade: row.DscModalidadeTarifaria, subgrupo: row.DscSubGrupo,
      inicio_vigencia: row.DatInicioVigencia, fim_vigencia: row.DatFimVigencia,
    };
    if (!isCurrent(mapped, today)) continue;
    const previous = bySlug.get(mapped.slug);
    if (previous && JSON.stringify(previous) !== JSON.stringify(mapped)) {
      throw new Error('Ambiguous current residential tariff for ' + mapped.slug);
    }
    bySlug.set(mapped.slug, mapped);
  }
  return [...bySlug.values()];
}
export function estimateEnergy(dist, consumption, flag) {
  const te = dist.tarifa_energia_kwh, tusd = dist.tarifa_uso_kwh, extra = flag.valor_adicional_kwh;
  if (![te, tusd, extra, consumption].every(Number.isFinite) ||
      te < 0 || tusd < 0 || extra < 0 || consumption <= 0) return null;
  const total = consumption * (te + tusd + extra);
  if (!Number.isFinite(total)) return null;
  return { tarifa_kwh: te + tusd, tarifa_energia_kwh: te, tarifa_uso_kwh: tusd,
    valor_estimado: Number(total.toFixed(2)),
    metodologia: 'TE + TUSD + bandeira sobre consumo informado; sem tributos, iluminação pública ou custo mínimo de disponibilidade.' };
}
