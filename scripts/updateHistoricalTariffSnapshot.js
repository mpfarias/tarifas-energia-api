import axios from 'axios';
import {createReadStream} from 'node:fs';
import {writeFile,rename} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {SOURCE,parseAdvancedCSV,mapAdvancedRow,encodeAdvancedSnapshot} from '../services/advancedTariffService.js';
import {createHistoricalCollector,decodeHistoricalSnapshot} from '../services/historicalTariffModel.js';

// Optional local input is for an independently downloaded, verified official CSV.
const stream=process.argv[2]?createReadStream(process.argv[2]):
  (await axios.get(SOURCE,{responseType:'stream',timeout:30000,maxRedirects:0,signal:AbortSignal.timeout(180000)})).data;
const collector=createHistoricalCollector(mapAdvancedRow);
const capture=await parseAdvancedCSV(stream,undefined,{onRow:r=>collector.add(r)});
const historical=collector.finish(capture);
const rows=[...historical.groups.values()].flatMap(group=>group.map(JSON.parse));
const packed={...encodeAdvancedSnapshot({...capture,rows}),version:1,sourceRows:historical.sourceRows};
const encoded=gzipSync(JSON.stringify(packed),{level:9}).toString('base64');
const decoded=decodeHistoricalSnapshot(encoded,capture.date);
if(!decoded||decoded.total!==historical.total||decoded.groups.size!==historical.groups.size||
   [...historical.groups].some(([key,group])=>JSON.stringify(decoded.groups.get(key))!==JSON.stringify(group)))
  throw new Error('Historical capture round-trip validation failed');
const path=new URL('../data/tarifas-historicas-snapshot.txt',import.meta.url),temp=new URL(path.href+'.tmp');
await writeFile(temp,encoded+'\n');await rename(temp,path);
console.log('Historical snapshot:',capture.date,historical.total,historical.groups.size,encoded.length);
