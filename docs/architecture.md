# API architecture

[English](#english) · [Português](#português)

## English

This is a read-only data API, not an application UI or device-control system.
The public contracts are the REST operations documented in [OpenAPI](openapi.json)
and the MCP tools described in the [README](../README.md).

| Layer | Responsibility |
| --- | --- |
| `index.js`, `app.js` | Runtime lifecycle, HTTP composition, scheduled refresh startup |
| `routes/` | REST route registration; MCP HTTP and Swagger delivery adapters |
| `controllers/` | REST request parsing/delegation, HTTP status, response headers and JSON encoding |
| `middleware/` | Request protection, HTTP contract and existing residential cache availability guard |
| `mcp/` | MCP tool schemas, registration and JSON-RPC tool results |
| `domain/` | Validation, selection, calculations, historical queries, identity and municipality models |
| `services/` | Shared tariff operation orchestration, official ANEEL I/O, snapshot initialization and refresh |
| `data/` | Versioned official-source snapshots and reference data |
| `test/`, `scripts/` | Regression/architecture tests, data maintenance and smoke checks |

REST tariff requests follow routes → controllers → tariff operations → domain
and data providers. MCP tools use the same tariff operations without depending
on REST handlers. `services/tariffOperations.js` validates input before reading
a snapshot, captures the Brasília civil date once per operation, retrieves
flag data only when required, invokes the domain model, and returns the result
and source metadata or a typed invalid/unavailable outcome. The adapters retain
their original schemas, request normalization, pagination defaults and limits
(REST 50/100, MCP 20/20 for paged tariff queries), response envelopes, HTTP
headers, and MCP response-size limit. The REST savings endpoint still rejects
investment input, while its payback endpoint requires it; the MCP savings tool
continues to accept it optionally. All nine shared MCP tools are tested against
the corresponding REST operations, including both savings and payback. Domain modules depend only on other domain modules, read-only JSON
reference data or local decompression; they never depend on a network client,
HTTP transport or the mutable cache. Services cannot import transport layers.
The architecture test checks the static runtime import graph, module boundaries
and compatibility exports.

The advanced tariff query parser and filtering logic are in
`domain/advancedTariffModel.js`; the provider keeps its previous named exports
pointing to these same functions. No tariff formula, snapshot content, cache
lifecycle, HTTP route, error envelope or MCP tool schema is changed by this
reorganization. The legacy residential cache still uses its existing shared
state; cache encapsulation remains a separate change. The legacy offline import script is retained, not part
of the runtime graph; its old input/output is not used by current refresh jobs.

## Português

Esta é uma API de dados somente para leitura, não um sistema de interface ou
controle de dispositivos. Os contratos públicos são as operações REST do
[OpenAPI](openapi.json) e as ferramentas MCP do [README em português](../README.pt-BR.md).

| Camada | Responsabilidade |
| --- | --- |
| `index.js`, `app.js` | Ciclo de execução, composição HTTP e início das atualizações agendadas |
| `routes/` | Registro de rotas REST; adaptadores HTTP do MCP e entrega Swagger |
| `controllers/` | Encaminhamento e validação das requisições REST, status, cabeçalhos e JSON |
| `middleware/` | Proteção, contrato HTTP e verificação existente de disponibilidade do cache residencial |
| `mcp/` | Esquemas, registro de ferramentas MCP e resultados JSON-RPC |
| `domain/` | Validação, seleção, cálculos, histórico, identidade e modelos de municípios |
| `services/` | Orquestração tarifária compartilhada, coleta ANEEL, inicialização e atualização de snapshots |
| `data/` | Snapshots versionados e dados de referência |
| `test/`, `scripts/` | Testes de regressão e arquitetura, manutenção de dados e verificações de produção |

As consultas tarifárias REST seguem rotas → controladores → operações
tarifárias → domínio e provedores. As ferramentas MCP usam as mesmas operações,
sem depender dos controladores REST. `services/tariffOperations.js` valida
antes de ler o snapshot, captura a data civil de Brasília uma vez por operação,
obtém as bandeiras somente quando necessário, executa o domínio e retorna dados
e metadados de origem ou um resultado de entrada inválida/indisponibilidade.
Os adaptadores preservam os esquemas, normalização, paginação padrão e máxima
(REST 50/100, MCP 20/20 nas consultas paginadas), formatos de resposta, cabeçalhos
HTTP e limite de tamanho da resposta MCP. O endpoint REST de economia continua
rejeitando investimento e o de retorno exige esse campo; a ferramenta MCP
continua aceitando-o opcionalmente. As nove ferramentas compartilhadas são
testadas contra as respectivas operações REST, incluindo economia e retorno. O domínio não depende de rede, transporte HTTP nem
cache mutável: usa outros módulos de domínio, JSON de referência somente para
leitura e descompressão local. Os serviços não importam camadas de transporte.
O teste de arquitetura verifica o grafo estático de importações, as fronteiras
entre camadas e as exportações de compatibilidade.

A consulta avançada foi extraída para `domain/advancedTariffModel.js`; o provedor
mantém as exportações anteriores apontando para as mesmas funções.
Não foram alterados cálculos, snapshots, ciclo de cache, rotas, respostas de erro
nem esquemas MCP. O cache residencial legado ainda usa estado compartilhado;
seu encapsulamento permanece uma etapa separada. O script de importação offline legado foi preservado e não integra
o grafo de execução nem as atualizações atuais.
