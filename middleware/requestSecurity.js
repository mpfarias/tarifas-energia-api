import { performance } from 'node:perf_hooks';
import { jsonError } from './httpContract.js';

// Constant-memory, per-process token bucket. No client-supplied IP or identity
// is trusted; this protects capacity, not per-client fairness.
export function createRequestBudget({burst, perSecond, maxActive, now=()=>performance.now()}){
  let tokens=burst, last=now(), active=0;
  return function acquire(res){
    const t=now();
    tokens=Math.min(burst,tokens+Math.max(0,t-last)*perSecond/1000);
    last=t;
    if(active>=maxActive||tokens<1)return false;
    tokens--;
    active++;
    let released=false;
    const release=()=>{
      if(released)return;
      released=true;
      active--;
      res.off('finish',release);
      res.off('close',release);
    };
    res.once('finish',release);
    res.once('close',release);
    return true;
  };
}

export const REST_BUDGET=Object.freeze({burst:120,perSecond:20,maxActive:32});
export const MCP_BUDGET=Object.freeze({burst:40,perSecond:10,maxActive:8});

const docPath=/^\/(?:docs(?:\/|$)|openapi\.json\/?$)/i;
const healthPath=/^\/(?:distribuidoras\/status\/?)?$/i;
export function securityHeaders(req,res,next){
  res.set({
    'X-Content-Type-Options':'nosniff',
    'X-Frame-Options':'DENY',
    'Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
  });
  next();
}

export function createRestProtection(options=REST_BUDGET,onThrottle=()=>{}){
  const acquire=createRequestBudget(options);
  return (req,res,next)=>{
    if(Buffer.byteLength(req.originalUrl,'utf8')>8192)
      return jsonError(res,414,'URL da requisição excede o limite permitido.');
    // Swagger has a dedicated limiter; health checks never consume
    // the data-operation budget. OPTIONS is a cheap, side-effect-free check.
    if(docPath.test(req.path)||healthPath.test(req.path)&&['GET','HEAD'].includes(req.method)||req.method==='OPTIONS')return next();
    if(!acquire(res)){onThrottle('rest');return jsonError(res.set('Retry-After','1'),429,'Muitas requisições. Tente novamente em instantes.');}
    next();
  };
}

export function restCors(req,res,next){
  if(!docPath.test(req.path)){
    res.set({
      'Access-Control-Allow-Origin':'*',
      'Access-Control-Expose-Headers':'Allow, Retry-After, X-Tariff-Source, X-Tariff-Data-Date'
    });
  }
  next();
}


// Only bounded aggregate counters; no addresses, paths, bodies or credentials.
export function createSecurityCounters(){
  const totals={rest:0,mcp:0,docs:0};
  return {
    record(kind){if(Object.hasOwn(totals,kind))totals[kind]=Math.min(Number.MAX_SAFE_INTEGER,totals[kind]+1);},
    drain(){const snapshot={...totals};totals.rest=0;totals.mcp=0;totals.docs=0;return snapshot;}
  };
}
