/* Swagger UI is intentionally same-origin and the documented operations are read-only. */
const fixedGet = new Set([
  '/', '/openapi.json', '/distribuidoras/status', '/distribuidoras/atualizar/csv-url',
  '/distribuidoras', '/distribuidoras/cache', '/distribuidoras/slugs',
  '/distribuidoras/selecionaveis', '/distribuidoras/buscar', '/identificadores/distribuidoras',
  '/distribuidoras/bandeira/atual', '/distribuidoras/bandeira/historico',
  '/tarifas/filtro', '/tarifas/historico', '/tarifas/evolucao', '/tarifas/comparacao', '/tarifas/simulacao/branca', '/tarifas/consumo/equipamento', '/tarifas/consumo/projecao', '/tarifas/consumo/residencial'
]);
const fixedPost = new Set(['/distribuidoras/projecao','/tarifas/lote','/tarifas/simulacao/economia','/tarifas/simulacao/retorno','/tarifas/consumo/equipamentos','/tarifas/consumo/medicoes']);
const dynamicGet = [
  /^\/distribuidoras\/[A-Za-z0-9-]+$/,
  /^\/distribuidoras\/estado\/[A-Za-z]{2}$/,
  /^\/municipios\/\d{7}\/distribuidoras$/
];
window.SwaggerUIBundle({
  url:'/openapi.json',
  dom_id:'#swagger-ui',
  presets:[window.SwaggerUIBundle.presets.apis],
  layout:'BaseLayout',
  deepLinking:true,
  docExpansion:'list',
  filter:true,
  displayRequestDuration:true,
  supportedSubmitMethods:['get','post'],
  validatorUrl:null,
  queryConfigEnabled:false,
  persistAuthorization:false,
  withCredentials:false,
  requestInterceptor(request){
    const target=new URL(request.url,window.location.origin);
    const method=(request.method||'GET').toUpperCase();
    if(target.origin!==window.location.origin||
       !(method==='GET'&&(fixedGet.has(target.pathname)||dynamicGet.some(re=>re.test(target.pathname)))||
         method==='POST'&&fixedPost.has(target.pathname)))
      throw new Error('Only documented same-origin REST queries are allowed.');
    return request;
  }
});
