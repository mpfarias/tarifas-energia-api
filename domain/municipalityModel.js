export const ANEEL_RESOURCE = 'fd10c9d4-cb76-4020-a322-e79afb13eaf7';
export const ANEEL_SOURCE = 'https://dadosabertos.aneel.gov.br/dataset/indger-indicadores-gerenciais-da-distribuicao';
export const IBGE_SOURCE = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado';
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const codePattern = /^\d{7}$/;
const cnpjPattern = /^\d{14}$/;
const states = new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '));

export function buildMunicipalitySnapshot(ibge, aneel, month, retrieved, { minCoverage = 0.9 } = {}) {
  if (!monthPattern.test(month) || !/^\d{4}-\d{2}-\d{2}$/.test(retrieved) || month > retrieved.slice(0,7) ||
      !Array.isArray(ibge) || !Array.isArray(aneel) || !ibge.length || !aneel.length) throw new Error('Invalid coverage input');
  const municipalities = Object.create(null), providers = Object.create(null);
  const ids = new Set(), pairs = new Set(), generation = new Set();
  let zero = 0, unmatched = 0, included = 0;
  for (const row of ibge) {
    const code = String(row['municipio-id']), name = row['municipio-nome'], uf = row['UF-sigla'];
    if (!codePattern.test(code) || typeof name !== 'string' || !name.trim() || !states.has(uf) || municipalities[code])
      throw new Error('Invalid or duplicate IBGE municipality');
    municipalities[code] = [name,uf,[]];
  }
  for (const row of aneel) {
    const { _id, NumCNPJ:cnpj, CodMunicipioIBGE:code, QtdUCAtiva:count, SigAgente:name, NomAgente:legal,
      DatReferenciaInformada:period, DatGeracaoConjuntoDados:generated } = row;
    if (!Number.isSafeInteger(_id) || ids.has(_id) || period !== month+'-01' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(generated) || generated > retrieved ||
        typeof cnpj !== 'string' || !cnpjPattern.test(cnpj) || typeof code !== 'string' || !codePattern.test(code) ||
        typeof count !== 'string' || !/^\d+$/.test(count) || !Number.isSafeInteger(Number(count)) ||
        typeof name !== 'string' || !name.trim() || typeof legal !== 'string' || !legal.trim())
      throw new Error('Invalid or duplicate ANEEL record');
    ids.add(_id); generation.add(generated);
    const pair=cnpj+':'+code;
    if (pairs.has(pair)) throw new Error('Duplicate municipality/distributor observation');
    pairs.add(pair);
    if (Number(count) === 0) { zero++; continue; }
    if (!municipalities[code]) { unmatched++; continue; }
    const provider=[name,legal];
    if (providers[cnpj] && JSON.stringify(providers[cnpj])!==JSON.stringify(provider)) throw new Error('Conflicting distributor names');
    providers[cnpj]=provider;
    municipalities[code][2].push([cnpj,Number(count)]);
    included++;
  }
  if (generation.size !== 1) throw new Error('Inconsistent ANEEL generation date');
  const orderedMunicipalities=Object.fromEntries(Object.entries(municipalities).sort(([a],[b])=>a.localeCompare(b)));
  for (const value of Object.values(orderedMunicipalities)) value[2].sort(([a],[b])=>a.localeCompare(b));
  const matched=Object.values(orderedMunicipalities).filter(v=>v[2].length).length;
  if (matched/ibge.length < minCoverage) throw new Error('Incomplete municipality coverage; do not publish this reporting month');
  return {
    fonte_aneel:ANEEL_SOURCE,recurso_aneel:ANEEL_RESOURCE,fonte_ibge:IBGE_SOURCE,
    competencia:month,consultado_em:retrieved,geracao_aneel:[...generation][0],
    registros_aneel:aneel.length,registros_incluidos:included,registros_zero:zero,registros_codigo_nao_encontrado:unmatched,
    municipios_com_registros:matched,
    distribuidoras:Object.fromEntries(Object.entries(providers).sort(([a],[b])=>a.localeCompare(b))),
    municipios:orderedMunicipalities
  };
}

export function lookupMunicipality(snapshot, code) {
  if (typeof code !== 'string' || !codePattern.test(code)) return { status:400, body:{sucesso:false,erro:'Código IBGE deve conter 7 dígitos.'} };
  if (!Object.hasOwn(snapshot.municipios,code)) return {status:404,body:{sucesso:false,erro:'Código IBGE não encontrado na referência consultada.'}};
  const [nome,uf,observations]=snapshot.municipios[code];
  const distribuidoras=observations.map(([cnpj,quantidade])=>{
    const [nome,razao_social]=snapshot.distribuidoras[cnpj];
    return {cnpj,nome,razao_social,unidades_consumidoras_ativas:quantidade};
  });
  return {status:200,body:{sucesso:true,dados:{codigo_ibge:code,nome,uf,distribuidoras,
    situacao:distribuidoras.length===0?'sem_registros':distribuidoras.length===1?'unica_observada':'multiplas_observadas'},
    fonte:{aneel:snapshot.fonte_aneel,recurso:snapshot.recurso_aneel,ibge:snapshot.fonte_ibge,
      competencia:snapshot.competencia,consultado_em:snapshot.consultado_em,geracao_aneel:snapshot.geracao_aneel,
      metodologia:'Unidades consumidoras ativas positivas informadas no INDGER; cobertura observada, não perímetro legal de concessão.'}}};
}

// One municipality per line makes monthly changes reviewable without duplicating distributor names.
export function serializeMunicipalitySnapshot(snapshot) {
  const { municipios,distribuidoras,...meta }=snapshot;
  const lines=Object.entries(meta).map(([k,v])=>'  '+JSON.stringify(k)+': '+JSON.stringify(v)+',');
  const objectLines=(obj)=>Object.entries(obj).map(([k,v])=>'    '+JSON.stringify(k)+': '+JSON.stringify(v)).join(',\n');
  return '{\n'+lines.join('\n')+'\n  "distribuidoras": {\n'+objectLines(distribuidoras)+'\n  },\n  "municipios": {\n'+objectLines(municipios)+'\n  }\n}\n';
}
