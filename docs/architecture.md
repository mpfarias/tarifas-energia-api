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
| `services/` | Official ANEEL I/O, CSV parsing, snapshot initialization and cache refresh |
| `data/` | Versioned official-source snapshots and reference data |
| `test/`, `scripts/` | Regression/architecture tests, data maintenance and smoke checks |

Business requests follow routes → controllers → domain and data providers.
MCP tools also use domain models and data providers, without depending on REST
handlers. Domain modules depend only on other domain modules, read-only JSON
reference data or local decompression; they never depend on a network client,
HTTP transport or the mutable cache. Services cannot import transport layers.
The architecture test checks the static runtime import graph, module boundaries
and compatibility exports.

The advanced tariff query parser and filtering logic are in
`domain/advancedTariffModel.js`; the provider keeps its previous named exports
pointing to these same functions. No tariff formula, snapshot content, cache
lifecycle, HTTP route, error envelope or MCP tool schema is changed by this
reorganization. The legacy residential cache still uses its existing shared
state; cache encapsulation and further REST/MCP orchestration consolidation
are separate changes. The legacy offline import script is retained, not part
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
| `services/` | Coleta ANEEL, leitura CSV, inicialização de snapshots e atualização do cache |
| `data/` | Snapshots versionados e dados de referência |
| `test/`, `scripts/` | Testes de regressão e arquitetura, manutenção de dados e verificações de produção |

As requisições de negócio seguem rotas → controladores → domínio e provedores
de dados. As ferramentas MCP também usam o domínio e os provedores, sem depender
dos controladores REST. O domínio não depende de rede, transporte HTTP nem
cache mutável: usa outros módulos de domínio, JSON de referência somente para
leitura e descompressão local. Os serviços não importam camadas de transporte.
O teste de arquitetura verifica o grafo estático de importações, as fronteiras
entre camadas e as exportações de compatibilidade.

A consulta avançada foi extraída para `domain/advancedTariffModel.js`; o provedor
mantém as exportações anteriores apontando para as mesmas funções.
Não foram alterados cálculos, snapshots, ciclo de cache, rotas, respostas de erro
nem esquemas MCP. O cache residencial legado ainda usa estado compartilhado;
seu encapsulamento e a consolidação da orquestração REST/MCP ficam para etapas
separadas. O script de importação offline legado foi preservado e não integra
o grafo de execução nem as atualizações atuais.
