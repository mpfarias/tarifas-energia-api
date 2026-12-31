import metadata from '../package.json' with { type: 'json' };
import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createDistribuidorasRouter} from '../routes/distribuidoras.routes.js';
import { saoPauloDate } from '../domain/tariffModel.js';
import flags from '../data/bandeiras.js';
import { SOURCE } from '../services/advancedTariffService.js';
test('HTTP endpoints: status, input validation, estimates and expired tariffs', async () => {
  const today=saoPauloDate();
  const month=today.slice(0,7);
  const previous = flags.slice();
  if (!flags.some(f=>f.mes===month)) flags.push({mes:month,tipo:'verde',valor_adicional_kwh:0});
  const row={distribuidora:'Test',slug:'test',tarifa_energia_kwh:0.3,tarifa_uso_kwh:0.4,inicio_vigencia:today,fim_vigencia:today};
  const snapshot={rows:[{...row,slug:'multi',estado:null,estados:['DF','GO']},row],source:{type:'aneel-live',date:today}};
  const app=express();app.use(express.json());app.use('/distribuidoras',createDistribuidorasRouter(()=>snapshot));
  const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const url='http://127.0.0.1:'+server.address().port+'/distribuidoras';
  const post=body=>fetch(url+'/projecao',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  try {
    const status = await fetch(url+'/status');
    assert.equal(status.status,200);
    assert.deepEqual(await status.json(),{sucesso:true,dados:{status:'ok',versao:metadata.version}});
    for (const uf of ['DF','GO']) {
      const response = await fetch(url+'/estado/'+uf);
      assert.equal(response.status,200);
      assert.equal((await response.json()).dados[0].slug,'multi');
    }
    assert.equal((await fetch(url+'/estado/AC')).status,404);
    assert.equal((await post({consumo_kwh:'10',distribuidora_slug:'test'})).status,400);
    assert.equal((await post({consumo_kwh:10,distribuidora_slug:'missing'})).status,404);
    const response=await post({consumo_kwh:10,distribuidora_slug:'test'});
    assert.equal(response.status,200);
    const data=(await response.json()).dados;
    assert.equal(data.valor_estimado,Number((10*(0.7+flags.find(x=>x.mes===month).valor_adicional_kwh)).toFixed(2)));
    row.fim_vigencia='2000-01-01';
    assert.equal((await post({consumo_kwh:10,distribuidora_slug:'test'})).status,503);
  } finally { flags.splice(0,flags.length,...previous); await new Promise(r=>server.close(r)); }
});

test('unloaded tariff cache returns 503, not false distributor 404', async () => {
  const snapshot={rows:[],source:null};
  const app = express(); app.use('/distribuidoras', createDistribuidorasRouter(()=>snapshot));
  const server = app.listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r));
  try {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/distribuidoras/estado/DF');
    assert.equal(res.status, 503); assert.equal(res.headers.get('retry-after'), '60');
  } finally { await new Promise(r => server.close(r)); }
});

test('CSV source is the configured official import URL even with no tariff cache', async () => {
  const snapshot={rows:[],source:null};
  const app = express(); app.use('/distribuidoras', createDistribuidorasRouter(()=>snapshot));
  const server = app.listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r));
  try {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/distribuidoras/atualizar/csv-url');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { sucesso: true, dados: { url: SOURCE } });
    assert.deepEqual(snapshot.rows, []);
  } finally { await new Promise(r => server.close(r)); }
});
