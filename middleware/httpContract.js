import spec from '../docs/openapi.json' with {type:'json'};

// Match the same case-insensitive, optional trailing slash paths as Express.
// Use the published OpenAPI inventory rather than maintaining separate REST lists.
const escapes=s=>s.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&');
const pattern=path=>new RegExp('^'+path.split('/').map(part=>/^\{[^}]+\}$/.test(part)?'[^/]+':escapes(part)).join('/')+(path==='/'?'':'/?')+'$','i');
const docs=['/docs','/openapi.json','/docs/init.js','/docs/theme.css','/docs/assets/swagger-ui.css','/docs/assets/swagger-ui-bundle.js'];
const entries=[
  ...Object.entries(spec.paths).map(([path,ops])=>[path,Object.keys(ops).filter(m=>['get','post','put','patch','delete','head','options'].includes(m)).map(m=>m.toUpperCase())]),
  ...docs.map(path=>[path,['GET']])
].map(([path,methods])=>({pattern:pattern(path),methods}));

export function jsonError(res,status,erro){
  return res.set('Cache-Control','no-store').status(status).json({sucesso:false,erro});
}

export function enforceHttpContract(req,res,next){
  const methods=new Set(entries.filter(e=>e.pattern.test(req.path)).flatMap(e=>e.methods));
  if(!methods.size)return jsonError(res,404,'Rota não encontrada.');
  if(methods.has('GET'))methods.add('HEAD');
  methods.add('OPTIONS');
  if(req.method==='OPTIONS'){
    const allow=[...methods].join(', ');
    if(res.get('Access-Control-Allow-Origin'))res.set({'Access-Control-Allow-Methods':allow,'Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'});
    return res.set('Allow',allow).status(204).end();
  }
  if(!methods.has(req.method))return jsonError(res.set('Allow',[...methods].join(', ')),405,'Método HTTP não permitido para esta rota.');
  next();
}

export function notFound(req,res){
  return jsonError(res,404,'Rota não encontrada.');
}

// Never reflect parser payloads, file paths, exception messages or stacks.
const clientMessages={
  400:'Requisição inválida ou JSON malformado.',
  403:'Acesso não permitido.',
  404:'Rota não encontrada.',
  408:'Tempo limite da requisição excedido.',
  413:'Corpo da requisição excede o limite permitido.',
  415:'Tipo de conteúdo, codificação ou charset não suportado.',
  416:'Intervalo solicitado não disponível.'
};
export function handleHttpError(err,req,res,next){
  if(res.headersSent)return next(err);
  const candidate=err.status??err.statusCode;
  const status=Number.isInteger(candidate)&&Object.hasOwn(clientMessages,candidate)?candidate:500;
  if(status===500)console.error('HTTP request failed (internal error)');
  return jsonError(res,status,clientMessages[status]??'Erro interno do servidor.');
}
