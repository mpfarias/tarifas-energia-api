import express from 'express';
import {rateLimit} from 'express-rate-limit';
import {jsonError} from '../middleware/httpContract.js';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import swaggerUi from 'swagger-ui-dist';

const docDir=fileURLToPath(new URL('../docs/',import.meta.url));
const assets=swaggerUi.absolutePath();
const policy="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'";

// A dedicated, shared limit for all six filesystem-backed routes. No IP or
// caller-controlled key; documentation cannot exhaust the REST/MCP budgets.
export function createDocsRouter({limit=120,windowMs=10000}={},onThrottle=()=>{}){
  const router=express.Router();
  const docsLimiter=rateLimit({
    windowMs,limit,
    keyGenerator:()=> 'documentation',
    standardHeaders:'draft-7',legacyHeaders:false,
    handler:(_req,res)=>{
      onThrottle('docs');
      return jsonError(res,429,'Muitas requisições. Tente novamente em instantes.');
    }
  });
  function send(file,cache='no-cache'){
    return (req,res)=>{
      res.set({'Content-Security-Policy':policy,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Cache-Control':cache});
      res.sendFile(file,{cacheControl:false});
    };
  }
  router.get('/docs',docsLimiter,send(path.join(docDir,'index.html')));
  router.get('/openapi.json',docsLimiter,send(path.join(docDir,'openapi.json')));
  router.get('/docs/init.js',docsLimiter,send(path.join(docDir,'init.js')));
  router.get('/docs/theme.css',docsLimiter,send(path.join(docDir,'theme.css')));
  // Only the UI bundle and stylesheet are public; no demo, remote validator or OAuth redirect.
  router.get('/docs/assets/swagger-ui.css',docsLimiter,send(path.join(assets,'swagger-ui.css'),'public, max-age=3600'));
  router.get('/docs/assets/swagger-ui-bundle.js',docsLimiter,send(path.join(assets,'swagger-ui-bundle.js'),'public, max-age=3600'));
  return router;
}
