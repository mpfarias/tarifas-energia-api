import express from 'express';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import swaggerUi from 'swagger-ui-dist';

const docDir=fileURLToPath(new URL('../docs/',import.meta.url));
const assets=swaggerUi.absolutePath();
const policy="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'";

export function createDocsRouter(){
  const router=express.Router();
  function send(file,cache='no-cache'){
    return (req,res)=>{
      res.set({'Content-Security-Policy':policy,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cache-Control':cache});
      res.sendFile(file,{cacheControl:false});
    };
  }
  router.get('/docs',send(path.join(docDir,'index.html')));
  router.get('/openapi.json',send(path.join(docDir,'openapi.json')));
  router.get('/docs/init.js',send(path.join(docDir,'init.js')));
  router.get('/docs/theme.css',send(path.join(docDir,'theme.css')));
  // Only the UI bundle and stylesheet are public; no demo, remote validator or OAuth redirect.
  router.get('/docs/assets/swagger-ui.css',send(path.join(assets,'swagger-ui.css'),'public, max-age=3600'));
  router.get('/docs/assets/swagger-ui-bundle.js',send(path.join(assets,'swagger-ui-bundle.js'),'public, max-age=3600'));
  return router;
}
export default createDocsRouter();
