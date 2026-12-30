import express from 'express';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {createTariffMcpServer} from '../services/mcpTariffServer.js';
import {createRequestBudget,MCP_BUDGET} from '../middleware/requestSecurity.js';

// Public read-only data; no credentials, session storage or cross-origin browser access.
const allowedOrigin='https://tarifas-energia-api.onrender.com';
const fail=(res,status,message,code=-32000)=>res.status(status).json({jsonrpc:'2.0',id:null,error:{code,message}});

export function createMcpRouter(dependencies={},budget=MCP_BUDGET,onThrottle=()=>{}){
  const router=express.Router();
  const acquire=createRequestBudget(budget);
  let active=0;
  router.use((req,res,next)=>{
    res.set('Cache-Control','no-store');
    const origin=req.get('Origin');
    if(origin!==undefined&&origin!==allowedOrigin)return fail(res,403,'Origin not allowed.');
    if(req.method!=='POST')return fail(res.set('Allow','POST'),405,'Stateless MCP accepts POST only.');
    if(Object.keys(req.query).length)return fail(res,400,'Unexpected query parameters.');
    if(!req.is('application/json'))return fail(res,415,'Content-Type must be application/json.');
    if(!acquire(res)){onThrottle('mcp');return fail(res.set('Retry-After','1'),429,'Too many MCP requests.');}
    next();
  });
  router.post('/',express.json({limit:'32kb',inflate:false}),async(req,res)=>{
    if(!req.body||Array.isArray(req.body)||typeof req.body!=='object')
      return fail(res,400,'One JSON-RPC message per request is required.',-32600);
    if(active>=8){onThrottle('mcp');return fail(res.set('Retry-After','1'),429,'Too many concurrent MCP requests.');}
    active++;
    let server;
    try{
      server=createTariffMcpServer(dependencies);
      const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
      await server.connect(transport);
      await transport.handleRequest(req,res,req.body);
    }catch{
      if(!res.headersSent)return fail(res,500,'Internal server error.',-32603);
    }finally{
      try{await server?.close();}finally{active--;}
    }
  });
  // An unmatched MCP subpath still uses the JSON-RPC error envelope.
  router.use((req,res)=>fail(res,404,'MCP endpoint not found.'));
  router.use((err,req,res,next)=>{
    if(res.headersSent)return next(err);
    const status=[400,413,415].includes(err.status)?err.status:500;
    return fail(res,status,status===413?'MCP body exceeds 32 KiB.':status===415?'Unsupported content encoding.':
      status===400?'Invalid JSON.':'Internal server error.',status===400?-32700:-32000);
  });
  return router;
}
export default createMcpRouter();
