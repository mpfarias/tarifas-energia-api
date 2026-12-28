import { SOURCE } from './advancedTariffService.js';
import { isCurrent, saoPauloDate } from './tariffModel.js';

const day = 86400000;
const normalize = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const usableName = s => typeof s === 'string' && normalize(s) &&
  !['nao informado','nao se aplica','sem informacao'].includes(normalize(s));
const fresh = (date,today) => {
  const age = (Date.parse(today)-Date.parse(date))/day;
  return Number.isFinite(age) && age >= 0 && age <= 7;
};
const cnpjPattern = /^\d{14}$/;
const maskedCnpj = /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/;
const sort = (a,b) => a < b ? -1 : a > b ? 1 : 0;

export function parseIdentifier(query) {
  const value = query.identificador;
  if (Object.keys(query).length !== 1 || typeof value !== 'string' ||
      value.length > 256 || /[\x00-\x1f\x7f]/.test(value) || !normalize(value))
    throw new Error('Informe um identificador válido (CNPJ, nome ou slug).');
  const trimmed = value.trim();
  if (cnpjPattern.test(trimmed) || maskedCnpj.test(trimmed))
    return { cnpj:trimmed.replace(/\D/g,'') };
  if (/^[\d.\/-]+$/.test(trimmed)) throw new Error('CNPJ deve conter 14 dígitos ou a máscara padrão.');
  return { name:normalize(trimmed) };
}

export function resolveDistributor(indger, advanced, legacy, identifier, today = saoPauloDate()) {
  if (!fresh(advanced?.date,today) || !advanced.rows.some(r=>isCurrent(r,today)))
    return {status:503,body:{sucesso:false,erro:'Identificadores tarifários temporariamente indisponíveis.'}};
  const entries = new Map(), slugOwners = new Map();
  const entry = cnpj => {
    if (!entries.has(cnpj)) entries.set(cnpj,{cnpj,nomes_tarifarios:new Set(),razao_social_indger:null,
      aliases:new Map(),slugs_legados:new Set(),tarifa_vigente_disponivel:false});
    return entries.get(cnpj);
  };
  const alias = (e,nome,fonte) => {
    if (!usableName(nome)) return;
    if (!e.aliases.has(nome)) e.aliases.set(nome,new Set());
    e.aliases.get(nome).add(fonte);
  };
  for (const [cnpj,[short,legal]] of Object.entries(indger.distribuidoras)) {
    const e=entry(cnpj);
    e.razao_social_indger=usableName(legal)?legal:null;
    alias(e,short,'indger_sigla');alias(e,legal,'indger_razao_social');
  }
  for (const row of advanced.rows) {
    if (!isCurrent(row,today)) continue;
    const e=entry(row.cnpj);
    e.tarifa_vigente_disponivel=true;
    if (usableName(row.distribuidora)) e.nomes_tarifarios.add(row.distribuidora);
    alias(e,row.distribuidora,'tarifa_vigente');
  }
  if (fresh(legacy?.date,today)) {
    for (const row of legacy.rows) {
      if (!isCurrent(row,today) || !cnpjPattern.test(row.cnpj) || !usableName(row.distribuidora) || !usableName(row.slug)) continue;
      const e=entry(row.cnpj);
      alias(e,row.distribuidora,'cache_residencial');alias(e,row.slug,'slug_legado');
      if (!slugOwners.has(row.slug)) slugOwners.set(row.slug,new Set());
      slugOwners.get(row.slug).add(row.cnpj);
      e.slugs_legados.add(row.slug);
    }
  }
  const matches=[...entries.values()].filter(e=> identifier.cnpj ? e.cnpj===identifier.cnpj :
    [...e.aliases.keys()].some(n=>normalize(n)===identifier.name)).sort((a,b)=>sort(a.cnpj,b.cnpj))
    .map(e=>({...e,nomes_tarifarios:[...e.nomes_tarifarios].sort(sort),
      aliases:[...e.aliases].sort(([a],[b])=>sort(a,b)).map(([nome,fontes])=>({nome,fontes:[...fontes].sort(sort)})),
      slugs_legados:[...e.slugs_legados].filter(s=>slugOwners.get(s).size===1).sort(sort)}));
  const fonte={
    tarifas:{url:SOURCE,data_coleta:advanced.date,data_geracao:advanced.generation,vigencia_em:today},
    indger:{url:indger.fonte_aneel,recurso:indger.recurso_aneel,competencia:indger.competencia,data_geracao:indger.geracao_aneel},
    cache_residencial: fresh(legacy?.date,today)?{data_coleta:legacy.date}:null
  };
  if (!matches.length) return {status:404,body:{sucesso:false,erro:'Identificador não encontrado nas fontes consultadas.',fonte}};
  if (matches.length>1) return {status:409,body:{sucesso:false,erro:'Identificador ambíguo. Consulte pelo CNPJ.',candidatos:matches,fonte}};
  return {status:200,body:{sucesso:true,dados:matches[0],fonte}};
}
