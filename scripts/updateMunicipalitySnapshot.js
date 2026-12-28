import axios from 'axios';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { ANEEL_RESOURCE, IBGE_SOURCE, buildMunicipalitySnapshot, serializeMunicipalitySnapshot } from '../services/municipalityModel.js';
import { saoPauloDate } from '../services/tariffModel.js';

// Explicit reporting month: never silently promote a partially published newer month.
const month=process.argv[2];
const today=saoPauloDate();
if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month??'') || month>=today.slice(0,7))
  throw new Error('Usage: node scripts/updateMunicipalitySnapshot.js YYYY-MM (past reporting month)');
const client=axios.create({timeout:60000,maxRedirects:0,maxContentLength:15*1024*1024});
const {data:ibge}=await client.get(IBGE_SOURCE);
if (!Array.isArray(ibge) || ibge.length<5500) throw new Error('Incomplete IBGE municipality reference');
const aneel=[];
let total;
do {
  const {data}=await client.get('https://dadosabertos.aneel.gov.br/api/3/action/datastore_search',{params:{
    resource_id:ANEEL_RESOURCE,filters:JSON.stringify({DatReferenciaInformada:month+'-01'}),
    limit:1000,offset:aneel.length,sort:'_id asc',
    fields:'_id,NumCNPJ,SigAgente,NomAgente,CodMunicipioIBGE,QtdUCAtiva,DatReferenciaInformada,DatGeracaoConjuntoDados'
  }});
  const result=data?.result;
  if (!data?.success || !Array.isArray(result?.records) || !Number.isSafeInteger(result.total) ||
      result.total<1 || result.total>20000 || (total!==undefined && total!==result.total) ||
      !result.records.length) throw new Error('Incomplete ANEEL pagination');
  total=result.total;aneel.push(...result.records);
} while(aneel.length<total);
if (aneel.length!==total) throw new Error('Inconsistent ANEEL total');
const snapshot=buildMunicipalitySnapshot(ibge,aneel,month,today);
const target=new URL('../data/municipios-distribuidoras.json',import.meta.url);
let prior;
try { prior=JSON.parse(await readFile(target,'utf8')); } catch(e) { if(e.code!=='ENOENT') throw e; }
if (prior && (month<prior.competencia || snapshot.municipios_com_registros<prior.municipios_com_registros*0.98 ||
    Object.keys(snapshot.distribuidoras).length<Object.keys(prior.distribuidoras).length*0.95))
  throw new Error('Coverage regression or older reporting period: manual review required');
const tmp=new URL(target.href+'.tmp');
await writeFile(tmp,serializeMunicipalitySnapshot(snapshot));await rename(tmp,target);
console.log(month,snapshot.municipios_com_registros,'municipalities,',snapshot.registros_incluidos,'observations,',Object.keys(snapshot.distribuidoras).length,'distributors');
