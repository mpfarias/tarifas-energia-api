import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import express from 'express';
import {buildMunicipalitySnapshot,lookupMunicipality,serializeMunicipalitySnapshot} from '../services/municipalityModel.js';
import routes from '../routes/municipios.routes.js';

const snapshot=JSON.parse(readFileSync(new URL('../data/municipios-distribuidoras.json',import.meta.url)));
const ibge=[{'municipio-id':5300108,'municipio-nome':'Brasília','UF-sigla':'DF'},{'municipio-id':4219002,'municipio-nome':'Urussanga','UF-sigla':'SC'}];
const row={_id:1,NumCNPJ:'07522669000192',SigAgente:'Neoenergia Brasília',NomAgente:'Neoenergia S.A.',
  CodMunicipioIBGE:'5300108',QtdUCAtiva:'23',DatReferenciaInformada:'2026-10-01',DatGeracaoConjuntoDados:'2026-12-05'};
const build=(rows)=>buildMunicipalitySnapshot(ibge,rows,'2026-10','2026-12-28',{minCoverage:0});
test('snapshot exact joins, positive active observations, no inferred coverage, and stable serialization',()=>{
  const s=build([row,{...row,_id:2,NumCNPJ:'08336783000190',SigAgente:'Other',NomAgente:'Other S.A.'},
    {...row,_id:3,CodMunicipioIBGE:'4219002',QtdUCAtiva:'0'},
    {...row,_id:4,CodMunicipioIBGE:'9999999'}]);
  assert.equal(s.registros_incluidos,2);assert.equal(s.registros_zero,1);assert.equal(s.registros_codigo_nao_encontrado,1);
  const a=lookupMunicipality(s,'5300108').body;assert.equal(a.dados.situacao,'multiplas_observadas');
  assert.deepEqual(a.dados.distribuidoras.map(d=>d.cnpj),['07522669000192','08336783000190']);
  assert.equal(a.fonte.competencia,'2026-10');assert.equal(lookupMunicipality(s,'4219002').body.dados.situacao,'sem_registros');
  assert.deepEqual(JSON.parse(serializeMunicipalitySnapshot(s)),s);
});
test('rejects incomplete months, ambiguous duplicates, mismatched period and invalid counts',()=>{
  assert.throws(()=>buildMunicipalitySnapshot(ibge,[row],'2026-10','2026-12-28'),/Incomplete/);
  assert.throws(()=>build([row,{...row,_id:2}]),/Duplicate/);
  assert.throws(()=>build([row,row]),/duplicate/);
  for(const bad of [{QtdUCAtiva:'-1'},{QtdUCAtiva:'1.5'},{DatReferenciaInformada:'2026-11-01'},{NumCNPJ:'7522669000192'}]) 
    assert.throws(()=>build([{...row,...bad}]),/Invalid/);
});
test('committed data integrity and real cases',()=>{
  let matched=0,observations=0,multiple=0;
  for(const [code,[name,uf,entries]] of Object.entries(snapshot.municipios)){
    assert.match(code,/^\d{7}$/);assert.ok(name);assert.match(uf,/^[A-Z]{2}$/);
    if(entries.length)matched++;if(entries.length>1)multiple++;
    assert.equal(new Set(entries.map(e=>e[0])).size,entries.length);
    for(const [cnpj,count] of entries){assert.match(cnpj,/^\d{14}$/);assert.ok(snapshot.distribuidoras[cnpj]);assert.ok(Number.isSafeInteger(count)&&count>0);observations++;}
  }
  assert.equal(matched,snapshot.municipios_com_registros);
  assert.equal(observations,snapshot.registros_incluidos);
  assert.equal(observations+snapshot.registros_zero+snapshot.registros_codigo_nao_encontrado,snapshot.registros_aneel);
  assert.ok(multiple>0);assert.ok(Object.keys(snapshot.municipios).length>=5500);
  assert.equal(lookupMunicipality(snapshot,'5300108').body.dados.distribuidoras[0].cnpj,'07522669000192');
  assert.equal(lookupMunicipality(snapshot,'4219002').body.dados.situacao,'multiplas_observadas');
});
test('HTTP municipality lookup is cache-independent; 400, 404, and known without records',async()=>{
  const app=express();app.use('/municipios',routes);
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const url='http://127.0.0.1:'+server.address().port+'/municipios/';
  try {
    const get=code=>fetch(url+code+'/distribuidoras');
    const valid=await get('5300108');assert.equal(valid.status,200);assert.equal((await valid.json()).dados.nome,'Brasília');
    const multiple=await get('4219002');assert.equal(multiple.status,200);assert.ok((await multiple.json()).dados.distribuidoras.length>1);
    const missing=Object.keys(snapshot.municipios).find(k=>!snapshot.municipios[k][2].length);
    if(missing){const res=await get(missing);assert.equal(res.status,200);assert.equal((await res.json()).dados.situacao,'sem_registros');}
    assert.equal((await get('123')).status,400);assert.equal((await get('9999999')).status,404);
  } finally {await new Promise(r=>server.close(r));}
});
