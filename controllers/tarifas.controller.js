import {createTariffOperations} from '../services/tariffOperations.js';

export function createTariffController(getSnapshot,getHistory,getFlags){
  const operations=createTariffOperations({getAdvanced:getSnapshot,getHistory,getFlags});
  const respond=(res,outcome,unavailable='Histórico tarifário temporariamente indisponível.')=>{
    if(outcome.kind==='invalid')return res.status(400).json({sucesso:false,erro:outcome.message});
    if(outcome.kind==='unavailable')return res.set('Retry-After','60').status(503).json({sucesso:false,erro:unavailable});
    return res.set('X-Tariff-Source',outcome.source).set('X-Tariff-Data-Date',outcome.date).json(outcome.result);
  };
  const query=(operation,unavailable)=>(req,res)=>respond(res,operation(req.query),unavailable);
  const body=(operation,{measurements=false,forbidInvestment=false}={})=>(req,res)=>{
    if(measurements)res.set('Cache-Control','no-store');
    if(!req.is('application/json'))return res.status(415).json({sucesso:false,erro:'Use Content-Type: application/json.'});
    if(Object.keys(req.query).length)return res.status(400).json({sucesso:false,erro:'Informe as consultas somente no corpo JSON.'});
    if(forbidInvestment&&req.body&&Object.hasOwn(req.body,'investimento_reais'))
      return res.status(400).json({sucesso:false,erro:'Use /simulacao/retorno para informar investimento_reais.'});
    return respond(res,operation(req.body));
  };
  return {
    filter:query(operations.filter,'Tarifas vigentes temporariamente indisponíveis.'),
    history:query(operations.history),
    evolution:query(operations.evolution),
    comparison:query(operations.comparison),
    whiteTariff:query(operations.whiteTariff),
    equipment:query(operations.equipment),
    projection:query(operations.projection),
    residential:query(operations.residential),
    savings:body(operations.savings,{forbidInvestment:true}),
    payback:body(operations.payback),
    equipmentProfile:body(operations.equipmentProfile),
    measurements:body(operations.measurements,{measurements:true}),
    batch:body(operations.batch)
  };
}
