# Brazilian Electricity Tariffs API

<p align="center"><strong>Official ANEEL tariff data for energy applications, IoT and AI.</strong></p>
<p align="center">Query tariffs and distributors, analyze validity periods, and estimate energy consumption costs.</p>
<p align="center"><strong>English</strong> · <a href="README.pt-BR.md">Português (Brasil)</a></p>

<p align="center">
  <a href="https://github.com/mpfarias/tarifas-energia-api/releases/latest"><img alt="Stable release" src="https://img.shields.io/github/v/release/mpfarias/tarifas-energia-api?color=0e7490"></a>
  <a href="https://github.com/mpfarias/tarifas-energia-api/actions/workflows/cache-tests.yml"><img alt="Automated tests" src="https://github.com/mpfarias/tarifas-energia-api/actions/workflows/cache-tests.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/mpfarias/tarifas-energia-api?color=0e7490"></a>
  <img alt="Node.js 22" src="https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white">
  <img alt="REST API" src="https://img.shields.io/badge/API-REST-2563eb">
  <img alt="MCP Streamable HTTP" src="https://img.shields.io/badge/MCP-Streamable%20HTTP-7c3aed">
  <a href="https://tarifas-energia-api.onrender.com/distribuidoras/status"><img alt="Check API status" src="https://img.shields.io/badge/API-check%20status-0e7490"></a>
</p>
<p align="center">
  <a href="https://github.com/mpfarias/tarifas-energia-api/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/mpfarias/tarifas-energia-api?style=flat"></a>
  <a href="https://github.com/mpfarias/tarifas-energia-api/forks"><img alt="GitHub forks" src="https://img.shields.io/github/forks/mpfarias/tarifas-energia-api?style=flat"></a>
  <a href="https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica"><img alt="Official ANEEL data" src="https://img.shields.io/badge/Data-ANEEL-0f766e"></a>
</p>

**Public API:** [`https://tarifas-energia-api.onrender.com`](https://tarifas-energia-api.onrender.com) · **MCP:** `https://tarifas-energia-api.onrender.com/mcp`

<p align="center">
  <a href="https://tarifas-energia-api.onrender.com/docs"><strong>Try the API in Swagger</strong></a> ·
  <a href="https://tarifas-energia-api.onrender.com/distribuidoras/status">API status</a> ·
  <a href="https://github.com/mpfarias/tarifas-energia-api/releases/tag/v1.1.0">Release 1.1.0</a>
</p>

[Quick start](#quick-start) · [Capabilities](#explore-the-capabilities) · [Endpoints](#api-endpoints) · [AI integration](#ai-integration-via-model-context-protocol-mcp) · [Installation](#getting-started) · [Methodology](#tariff-methodology-and-official-sources) · [Tests](#tests) · [License](#license)

## Internal architecture

Business routes register HTTP handlers in `controllers/`; reusable tariff rules and calculations live in `domain/`, independent of Express, upstream requests and mutable caches. `services/` handles official data acquisition and caching, `mcp/` registers MCP tools, and `middleware/` applies HTTP policy. See [architecture and dependency rules](docs/architecture.md). Public REST and MCP contracts remain unchanged.

REST and MCP now share `services/tariffOperations.js` for the nine common read-only operations: input validation, snapshot selection, flag lookup, domain execution and source metadata. REST-specific pagination, HTTP status/headers, MCP schema limits and tool result envelopes remain unchanged. Parity tests exercise both transports using the same fixtures.

## Version 1.1.0

This release adds three read-only REST operations while preserving the existing API contracts:

| Capability | Example input | Historical result | Try |
|---|---|---:|---|
| [Metered energy analysis](#metered-energy-analysis) | 4 measured intervals (9,000 Wh) | **9 kWh · BRL 7.40** | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Multi-equipment profile](#multi-equipment-consumption-profile) | Two 900 W AC units and a 5,500 W shower | **298.5 kWh · BRL 245.41** | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Energy savings and payback](#energy-savings-and-payback) | 1,500 W vs 900 W × 6 h/day × 30 days | **108 kWh · BRL 88.79 saved** | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Equipment consumption](#equipment-consumption-calculator) | 1,200 W × 8 h/day × 30 days | **288 kWh · BRL 214.09** | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/equipamento?cnpj=07522669000192&data=2025-01-01&potencia_w=1200&horas_por_dia=8&dias=30) |
| [Monthly projection](#monthly-consumption-projection) | 100 kWh over 10 days of a 31-day cycle | **310 kWh · BRL 230.44** | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/projecao?cnpj=07522669000192&data=2025-01-01&inicio_ciclo=2025-01-01&fim_ciclo=2025-01-31&fim_observacao=2025-01-10&consumo_kwh=100) |
| [Residential estimate](#detailed-residential-tariff-estimate) | 300 kWh; TE, TUSD and eligible flag | **BRL 246.64** | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/residencial?cnpj=07522669000192&data=2025-08-01&consumo_kwh=300&bandeira_aplicavel=true) |

Historical examples for Neoenergia Brasília (2025-01-01 for equipment and projection; 2025-08-01 for detailed estimate, savings, profile and metered analysis, with red tier 2 and confirmed flag applicability). Links query the public API. Results may change if historical source records are revised.

All 28 documented REST operations and nine MCP tools remain covered by regression checks. Estimates are not final bills; taxes and other charges are excluded. See [releases](https://github.com/mpfarias/tarifas-energia-api/releases) for version history.

## Interactive Swagger / OpenAPI reference

[**Open Swagger UI — try the endpoints**](https://tarifas-energia-api.onrender.com/docs) · [OpenAPI 3.0.3 specification (JSON)](https://tarifas-energia-api.onrender.com/openapi.json)

The reference covers 28 REST operations. Expand an operation, select `Try it out`, enter parameters (or the JSON body) and select `Execute`. The UI displays the cURL command, HTTP status, headers and actual response. Fixed examples captured on 2026-12-28 are illustrative; live results depend on source availability and validity. Long example lists have been shortened.

The UI is self-hosted, with no external CDN or validator, and permits only documented GET queries and the read-only POST cost estimates, savings/payback simulations, equipment profiles, metered readings and batch lookup calculations. The retired `/carregar-cache` route is excluded; MCP remains documented in the [AI integration guide](#ai-integration-via-model-context-protocol-mcp). To run locally, execute `npm ci` and `npm start` and open `http://localhost:3000/docs`.

## Quick start

No account or API key is required for public queries. Start with a read-only request:

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/filtro?uf=DF&subgrupo=B1&limite=3'
```

[Check API status](https://tarifas-energia-api.onrender.com/distribuidoras/status) · [Current tariff flag](https://tarifas-energia-api.onrender.com/distribuidoras/bandeira/atual) · [Tariff flag history](https://tarifas-energia-api.onrender.com/distribuidoras/bandeira/historico)

> [!IMPORTANT]
> TE and TUSD are regulated tariff components, not the final electricity bill. Check units, validity and source metadata. Unavailable or ambiguous data must not be treated as zero.

## Explore the capabilities

| What do you want to do? | Guide and examples | Try |
|---|---|---|
| [Simulate energy savings and payback](#energy-savings-and-payback) | Compare two usage scenarios and incremental investment | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Metered energy analysis](#metered-energy-analysis) | Usage and costs by device and interval | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Analyze multiple equipment groups](#multi-equipment-consumption-profile) | Aggregate costs, usage and ranking | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Calculate equipment consumption](#equipment-consumption-calculator) | Watts, hours, days and B1 TE/TUSD | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/equipamento?cnpj=07522669000192&data=2025-01-01&potencia_w=1200&horas_por_dia=8&dias=30) |
| [Project monthly consumption](#monthly-consumption-projection) | Observed kWh, remaining days and estimated cost | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/projecao?cnpj=07522669000192&data=2025-01-01&inicio_ciclo=2025-01-01&fim_ciclo=2025-01-31&fim_observacao=2025-01-10&consumo_kwh=100) |
| [Estimate detailed residential cost](#detailed-residential-tariff-estimate) | TE, TUSD and flag by reference month | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/residencial?cnpj=07522669000192&data=2025-08-01&consumo_kwh=300&bandeira_aplicavel=true) |
| [Resolve distributor identity](#distributor-identity-resolution) | CNPJ, official name and legacy slug | [JSON](https://tarifas-energia-api.onrender.com/identificadores/distribuidoras?identificador=07522669000192) |
| [Find municipal coverage](#municipality-distributor-lookup) | IBGE code and observed coverage | [JSON](https://tarifas-energia-api.onrender.com/municipios/5300108/distribuidoras) |
| [Search current tariffs](#advanced-tariff-search) | TE/TUSD, class, state and unit | [JSON](https://tarifas-energia-api.onrender.com/tarifas/filtro?uf=DF&distribuidora=Neoenergia+Bras%C3%ADlia&classe=Residencial&subclasse=Baixa+Renda&subgrupo=B1&modalidade=Convencional+pr%C3%A9-pagamento&posto=N%C3%A3o+se+aplica&unidade=R%24%2FkWh&pagina=1&limite=1) |
| [Look up historical tariffs](#historical-tariff-lookup-tetusd) | Validity date and resolution | [JSON](https://tarifas-energia-api.onrender.com/tarifas/historico?cnpj=07522669000192&data=2025-01-01&classe=Residencial&subclasse=Residencial&subgrupo=B1&modalidade=Convencional&posto=N%C3%A3o+se+aplica&unidade=R%24%2FkWh&pagina=1&limite=1) |
| [Analyze tariff evolution](#historical-tariff-evolution-by-period) | Intervals, gaps and overlaps | [JSON](https://tarifas-energia-api.onrender.com/tarifas/evolucao?cnpj=07522669000192&data_inicio=2024-10-22&data_fim=2025-10-21&classe=Residencial&subclasse=Residencial&subgrupo=B1&modalidade=Convencional&posto=N%C3%A3o+se+aplica&unidade=R%24%2FkWh&pagina=1&limite=1) |
| [Compare distributors](#comparable-tariffs-across-distributors) | Same date, category and unit | [JSON](https://tarifas-energia-api.onrender.com/tarifas/comparacao?cnpjs=07522669000192%2C02341470000144&data=2025-01-01&classe=Residencial&subclasse=Residencial&subgrupo=B1&modalidade=Convencional&posto=N%C3%A3o+se+aplica&unidade=R%24%2FkWh) |
| [Simulate white tariff](#white-tariff-simulation) | Consumption by time-of-use period | [JSON](https://tarifas-energia-api.onrender.com/tarifas/simulacao/branca?cnpj=07522669000192&data=2025-01-01&classe=Residencial&subclasse=Residencial&subgrupo=B1&ponta_kwh=30&intermediario_kwh=30&fora_ponta_kwh=240) |
| [Integrate IoT devices](#iot-integration-and-bounded-batch-tariff-lookup) | Up to 20 exact lookups per batch | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Connect AI agents](#ai-integration-via-model-context-protocol-mcp) | Nine read-only MCP tools | [SDK / MCP](#connect-using-the-official-sdk-nodejs) |
| [Estimate costs](#energy-cost-estimation) | Residential estimate with current tariff flag | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Query tariff flags](#tariff-flags) | Monthly history and current flag | [JSON](https://tarifas-energia-api.onrender.com/distribuidoras/bandeira/atual) |

Select a guide for parameters, examples and limitations. Expand the longer JSON responses with a click.

---

## Overview

The Brazilian Electricity Tariffs API provides structured access to electricity tariff information based on data from ANEEL, the Brazilian National Electric Energy Agency.

The project was developed to simplify electricity tariff data integration and support applications related to energy monitoring, consumption analysis, and cost estimation.

## Features

<details>
<summary><strong>Expand the complete feature inventory</strong></summary>

- Metered energy analysis (IoT) in Wh, with costs and tariff references by local date, interval and device.
- Multi-equipment consumption profile with aggregate and per-group costs, annual projection and usage ranking.
- Energy savings and simple payback simulator for equipment upgrades or usage changes, including optional official flags.
- Equipment consumption and regulated cost calculator from explicit power and usage.
- Billing-cycle consumption projection using observed daily average and reference TE/TUSD cost.
- Detailed historical residential estimate: TE, TUSD and official flag with explicit applicability confirmation.
- Read-only MCP integration for AI agents and compatible clients
- Electricity distributor search by name
- Distributor filtering by Brazilian state
- Bounded tariff batch lookup and IoT gateway integration
- White time-of-use tariff simulation versus conventional tariff
- Comparable regulated TE/TUSD across distributors at the same date and category
- Historical tariff evolution by date range with gap and overlap reporting
- Historical TE/TUSD lookup by distributor CNPJ and validity date
- Advanced current tariff search by class, subclass, subgroup, modality, distributor, state, time-of-use period and unit
- Observed electricity distributors by IBGE municipality code
- Cached electricity tariff information
- Current tariff flag information
- Distributor identity resolution by CNPJ, observed official names and legacy slugs
- Energy consumption cost estimation
- CSV data processing
- JSON-based REST API responses

</details>

## Technology Stack

<details>
<summary><strong>Expand the technology stack</strong></summary>

| Technology | Purpose |
|---|---|
| JavaScript | Application development |
| Node.js | Server-side runtime |
| Express.js | REST API framework |
| Axios | HTTP requests and external data integration |
| CSV Parser | CSV data processing |
| Model Context Protocol SDK / Zod | Streamable HTTP and strict tool input validation |
| Nodemon | Development environment |

</details>

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API root response |
| GET | `/docs` | Interactive Swagger UI reference |
| GET | `/openapi.json` | OpenAPI JSON specification |
| POST | `/mcp` | Read-only MCP Streamable HTTP: nine tariff tools |
| GET | `/identificadores/distribuidoras?identificador=VALUE` | Resolve distributor CNPJ, official names and legacy slugs |
| GET | `/municipios/:codigoIbge/distribuidoras` | Look up observed distributors by seven-digit IBGE municipality code |
| POST | `/tarifas/lote` | Read-only batch of 1–20 exact tariff lookups for devices and applications |
| GET | `/tarifas/consumo/equipamento` | Estimate equipment kWh and residential B1 TE/TUSD cost |
| GET | `/tarifas/consumo/projecao` | Project cycle kWh and residential B1 TE/TUSD cost |
| GET | `/tarifas/consumo/residencial` | Estimate TE, TUSD, flag and total at a reference date |
| POST | `/tarifas/consumo/equipamentos` | Rank and aggregate 1–50 equipment groups on the same B1 tariff |
| POST | `/tarifas/consumo/medicoes` | Cost of actual metered usage by device and local date |
| POST | `/tarifas/simulacao/economia` | Compare monthly/annual energy savings at an official reference tariff |
| POST | `/tarifas/simulacao/retorno` | Same comparison with incremental investment and simple payback |
| GET | `/tarifas/simulacao/branca` | Simulate white vs conventional TE/TUSD with explicit kWh per period |
| GET | `/tarifas/comparacao` | Compare official TE/TUSD for 2–10 distributors on the same date and category |
| GET | `/tarifas/evolucao` | Chronological tariff evolution over an inclusive date range |
| GET | `/tarifas/historico?cnpj=CNPJ&data=YYYY-MM-DD` | Query historical regulated TE/TUSD by date |
| GET | `/tarifas/filtro` | Search current official application tariffs with pagination |
| GET | `/distribuidoras/atualizar/csv-url` | Configured official CSV URL (metadata only) |
| GET | `/distribuidoras/status` | Check API status |
| GET | `/distribuidoras/bandeira/atual` | Retrieve current tariff flag |
| GET | `/distribuidoras/bandeira/historico` | Retrieve effective monthly tariff flag history |
| GET | `/distribuidoras/cache` | Retrieve cached distributors |
| GET | `/distribuidoras` | List cached current residential tariffs |
| GET | `/distribuidoras/slugs` | List distributor identifiers |
| GET | `/distribuidoras/selecionaveis` | List selectable distributors |
| GET | `/distribuidoras/buscar?nome=NAME` | Search distributors by name |
| GET | `/distribuidoras/estado/:uf` | Filter distributors by state |
| GET | `/distribuidoras/:slug` | Retrieve a specific distributor |
| POST | `/distribuidoras/projecao` | Estimate energy consumption costs |

**Source metadata:** `GET /distribuidoras/atualizar/csv-url` returns the configured official ANEEL CSV URL used by tariff imports. It does not contact ANEEL, verify source availability, or refresh the cache. API consumers do not need this route.

## Distributor identity resolution

`GET /identificadores/distribuidoras?identificador=VALUE` resolves a single distributor identity by exact CNPJ (14 digits, including leading zeros, or standard punctuation), official short/legal name, or legacy slug. The query parameter is required, accepts one string up to 256 characters, and cannot be repeated. Text matching ignores case, accents and runs of punctuation/spacing; it is exact after normalization, not prefix, substring or fuzzy matching. Numeric-only input must be a CNPJ. A CNPJ is an observed identifier, not an independent registry validation.

Examples (URL-encode names and punctuation):

```bash
curl 'https://tarifas-energia-api.onrender.com/identificadores/distribuidoras?identificador=02341470000144'
curl 'https://tarifas-energia-api.onrender.com/identificadores/distribuidoras?identificador=Roraima%20Energia'
curl 'https://tarifas-energia-api.onrender.com/identificadores/distribuidoras?identificador=ambar-roraima'
```

Example response from the 28 December 2026 snapshots (source metadata and aliases can change):

<details>
<summary><strong>View JSON — distributor identity</strong></summary>

```json
{
  "sucesso": true,
  "dados": {
    "cnpj": "02341470000144",
    "nomes_tarifarios": [
      "Âmbar Roraima"
    ],
    "razao_social_indger": "RORAIMA ENERGIA S.A.",
    "aliases": [
      {
        "nome": "RORAIMA ENERGIA S.A.",
        "fontes": [
          "indger_razao_social"
        ]
      },
      {
        "nome": "Roraima Energia",
        "fontes": [
          "indger_sigla"
        ]
      },
      {
        "nome": "ambar-roraima",
        "fontes": [
          "slug_legado"
        ]
      },
      {
        "nome": "Âmbar Roraima",
        "fontes": [
          "cache_residencial",
          "tarifa_vigente"
        ]
      }
    ],
    "slugs_legados": [
      "ambar-roraima"
    ],
    "tarifa_vigente_disponivel": true
  },
  "fonte": {
    "tarifas": {
      "url": "https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4/download/tarifas-homologadas-distribuidoras-energia-eletrica.csv",
      "data_coleta": "2026-12-28",
      "data_geracao": "2026-12-28",
      "vigencia_em": "2026-12-28"
    },
    "indger": {
      "url": "https://dadosabertos.aneel.gov.br/dataset/indger-indicadores-gerenciais-da-distribuicao",
      "recurso": "fd10c9d4-cb76-4020-a322-e79afb13eaf7",
      "competencia": "2026-10",
      "data_geracao": "2026-12-05"
    },
    "cache_residencial": {
      "data_coleta": "2026-12-25"
    }
  }
}
```

</details>

- **200:** one matching CNPJ; `dados` includes the current tariff names, INDGER legal name (nullable), aliases and provenance, and currently usable unambiguous residential slugs. `tarifa_vigente_disponivel` means a current ordinary application tariff exists in the advanced dataset's supported coverage, not that every category is available.
- **400:** invalid/missing/repeated identifier or unsupported query parameter.
- **404:** no match in the consulted sources (not a statement that the entity does not exist).
- **409:** ambiguous alias; `candidatos` contains every matched CNPJ and its evidence, ordered by CNPJ. Retry with a candidate CNPJ. No automatic choice.
- **503:** advanced tariff snapshot is missing, stale (older than seven days) or has no current rows. Retry after 60 seconds.
- **Sources:** [ANEEL application tariffs](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica) (current records only, from the advanced tariff cache); [ANEEL INDGER commercial data](https://dadosabertos.aneel.gov.br/dataset/indger-indicadores-gerenciais-da-distribuicao) (the municipality snapshot's reporting month, including observed short and legal names); and the existing residential cache, when fresh. All joins use the exact CNPJ. The response reports source dates separately and the tariff source headers describe the advanced cache.
- **Limitations:** no invented aliases or inferred mergers; past names are only those observed in the available INDGER snapshot, not a comprehensive historical register. Generic placeholders such as “Não Informado” are not aliases. A distributor observed by INDGER may lack a current supported tariff. Empty `slugs_legados` means no verified unambiguous current residential slug in a fresh cache; use CNPJ in this resolver, not in legacy slug routes. Legacy endpoints and slug generation remain unchanged. Upstream ODbL data attribution remains in the response.

## Municipality distributor lookup

`GET /municipios/:codigoIbge/distribuidoras` returns distributors with positive active consumer-unit counts reported for the requested municipality in ANEEL INDGER commercial data. The path parameter must be a seven-digit IBGE municipality code, with no query parameters required. The municipality name and state come directly from IBGE; distributor names, CNPJs and counts come from ANEEL. No fuzzy name matching or inferred coverage is used.

```bash
curl 'https://tarifas-energia-api.onrender.com/municipios/5300108/distribuidoras'
```

Example response from the initial published snapshot:

<details>
<summary><strong>View JSON — municipality lookup</strong></summary>

```json
{
  "sucesso": true,
  "dados": {
    "codigo_ibge": "5300108",
    "nome": "Brasília",
    "uf": "DF",
    "distribuidoras": [{
      "cnpj": "07522669000192",
      "nome": "Neoenergia Brasília",
      "razao_social": "NEOENERGIA DISTRIBUIÇÃO BRASÍLIA S.A.",
      "unidades_consumidoras_ativas": 1291304
    }],
    "situacao": "unica_observada"
  },
  "fonte": {
    "aneel": "https://dadosabertos.aneel.gov.br/dataset/indger-indicadores-gerenciais-da-distribuicao",
    "recurso": "fd10c9d4-cb76-4020-a322-e79afb13eaf7",
    "ibge": "https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado",
    "competencia": "2026-10",
    "consultado_em": "2026-12-28",
    "geracao_aneel": "2026-12-05",
    "metodologia": "Unidades consumidoras ativas positivas informadas no INDGER; cobertura observada, não perímetro legal de concessão."
  }
}
```

</details>

- **HTTP 200:** valid municipality code with `unica_observada`, `multiplas_observadas`, or `sem_registros` (empty distributor array). Multiple distributors are returned in ascending CNPJ order, never automatically selected by size or name. For example, `4219002` (Urussanga, SC) has multiple observed providers.
- **HTTP 400:** malformed code; **HTTP 404:** seven-digit code absent from the IBGE reference. The lookup is independent of the live tariff cache and does not initiate upstream network requests.
- **Coverage:** observed active consumer units, not a legal concession boundary or confirmation of service at a specific property. A single observed distributor does not guarantee exclusivity; empty data does not imply no electricity service. The endpoint does not return tariffs or determine an individual customer's distributor. Use the CNPJ to compare tariff records from the separate tariff search.
- **Source and freshness:** the committed snapshot is built from a single reporting month, not a mixture of different periods. Initial capture: 5,571 IBGE municipalities; 5,557 with observations; 6,192 included observations across 98 distributors; 522 municipalities with multiple observations. Of 6,199 October 2026 source records, six reported zero active units and one had no matching IBGE code (1403205). November initially had only 76 rows and was not promoted. Source dates are returned with every result.
- **Data licensing:** ANEEL INDGER data is available under the [Open Data Commons Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/); attribution to ANEEL and IBGE is preserved in the dataset and responses. The repository's MIT license covers the application code, not a substitution for upstream data terms.

### Updating the municipality snapshot

The lookup uses a versioned local snapshot, not automatic real-time geographic updates. During monthly maintenance, confirm that a reporting month is substantially populated before updating. Run:

```bash
node scripts/updateMunicipalitySnapshot.js 2026-10
npm test
```

Replace the date with the verified reporting month. The script downloads official IBGE and INDGER data, checks complete pagination, exact joins, numeric counts, duplicates, and rejects coverage under 90% of IBGE codes or substantial regressions versus the previous snapshot. Review the resulting data diff, counts, unmatched codes, date and source before committing. Do not promote partial months just because they are newer. Legacy distributor and tariff endpoints are unchanged.

## Advanced tariff search

`GET /tarifas/filtro` — public read-only endpoint, independent of the legacy residential cache. All parameters are optional and combined with AND.

| Parameter | Meaning / default |
|---|---|
| `uf` | Two-letter Brazilian state code, using observed service coverage |
| `distribuidora` | Partial distributor name |
| `classe` | Exact ANEEL class label, e.g. `Residencial` |
| `subclasse` | Exact ANEEL subclass label, e.g. `Residencial` or `Baixa Renda` |
| `subgrupo` | Exact subgroup, e.g. `B1`, `B2`, `A4` |
| `modalidade` | Exact modality, e.g. `Convencional`, `Branca`, `Azul`, `Verde` |
| `posto` | Exact time-of-use label, e.g. `Ponta`, `Fora ponta`, `Intermediário` |
| `unidade` | `R$/kWh` or `R$/kW` (URL-encode special characters) |
| `pagina` | Integer 1–10000; default 1 |
| `limite` | Integer 1–100; default 50 |

Text comparisons are case- and accent-insensitive. Labels follow the official dataset; unknown valid text values return no matches. Omitted fields do not restrict results. Rows are ordered deterministically by distributor, CNPJ and remaining returned fields. Identical rows are deduplicated; distinct tariff periods, subclasses, resolutions and time-of-use periods remain separate. Pagination is consistent within a cache revision; check `fonte.data_coleta` if the cache changes between pages.

Example:

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/filtro?uf=DF&subgrupo=B1&subclasse=Residencial&modalidade=Branca&posto=Ponta&limite=1'
```

Example response from the ANEEL capture of 28 December 2026 (values and metadata change with official updates):

<details>
<summary><strong>View JSON — advanced tariff search</strong></summary>

```json
{
  "sucesso": true,
  "dados": [{
    "distribuidora": "Neoenergia Brasília",
    "cnpj": "07522669000192",
    "estados": ["DF"],
    "referencia_estados": "2026-10",
    "classe": "Residencial",
    "subclasse": "Residencial",
    "subgrupo": "B1",
    "modalidade": "Branca",
    "posto": "Ponta",
    "unidade": "R$/kWh",
    "te": 0.57483,
    "tusd": 0.8669,
    "inicio_vigencia": "2026-10-22",
    "fim_vigencia": "2027-10-21",
    "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.614, DE 22 DE OUTUBRO DE 2026"
  }],
  "paginacao": {"pagina": 1, "limite": 1, "total": 1, "total_paginas": 1},
  "fonte": {
    "url": "https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4/download/tarifas-homologadas-distribuidoras-energia-eletrica.csv",
    "data_coleta": "2026-12-28",
    "data_geracao": "2026-12-28",
    "vigencia_em": "2026-12-28"
  }
}
```

</details>

- **Coverage:** [ANEEL official application tariff dataset](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), ordinary consumption records (`DscDetalhe` and `SigAgenteAcessante` equal to `Não se aplica`); excludes generation, SCEE, APE, other special-detail categories, economic-base rates and unsupported units. Includes conventional, time-of-use and social tariff labels where published, but does not calculate discounts or eligibility.
- **Units:** official R$/MWh values are divided by 1,000; demand rates in R$/kW are unchanged. TE and TUSD are separate, signed official values (some social tariff components can be negative). Do not add demand and energy rates or treat these as final prices with taxes, fees or flags. A missing official resolution is returned as null; no resolution is inferred. Unknown state coverage is an empty array.
- **Validity:** inclusive start/end date in the Brasília time zone. The endpoint does not serve historical rates. A streamed CSV cache is refreshed at startup and every 24 hours, with a one-minute retry after failure; a previously validated cache can be served for up to 7 calendar days with current-date checks. Tariffs beginning in the following 7 days are retained internally to handle date transitions. The response exposes retrieval and dataset generation dates; `X-Tariff-Source` identifies live CSV (`aneel-csv`) or the versioned startup snapshot (`aneel-snapshot`), and `X-Tariff-Data-Date` identifies its retrieval date. A validated official startup snapshot is usable for at most seven calendar days, with the same per-row validity checks; live data replaces it atomically. During maintenance, run `node scripts/updateAdvancedTariffSnapshot.js` and `npm test` to refresh the snapshot at least weekly after verifying the source and diff. The initial capture is dated 2026-12-28. The advanced and historical startup snapshots were refreshed together from the official CSV generated on 2026-12-31 (4,950 advanced records in the validity window and 90,423 historical records across 115 distributors). This maintenance update does not establish that live ANEEL requests from Render are working.
- **Errors:** HTTP 400 for invalid, unknown or repeated parameters; HTTP 200 with an empty `dados` array for no matching results or an out-of-range page; HTTP 503 with `Retry-After` if the separate cache is unavailable or expired. Failed imports do not replace a valid cache. No public request triggers an upstream download.
- **Compatibility:** existing `/distribuidoras/*` endpoints retain their residential B1 conventional behavior, fields and projection methodology.

## Historical tariff lookup (TE/TUSD)

`GET /tarifas/historico` returns official application tariff records whose validity interval contains the requested date (both boundaries inclusive). Results are joined by the exact 14-digit distributor CNPJ, not by a potentially renamed distributor. Use the identity resolver to obtain a CNPJ when needed.

| Parameter | Required | Description |
|---|---|---|
| `cnpj` | Yes | 14 digits (including leading zeros) or standard formatted CNPJ |
| `data` | Yes | Valid calendar date, ISO YYYY-MM-DD, no future dates (Brasília time) |
| `classe`, `subclasse`, `subgrupo`, `modalidade`, `posto` | No | Exact official labels, case/accent insensitive |
| `unidade` | No | R$/kWh (energy) or R$/kW (demand) |
| `pagina`, `limite` | No | Positive integers: defaults 1 and 50; maximum 10000 and 100 |

Only one value per parameter is accepted. Unknown parameters, invalid CNPJ formats, invalid dates, future dates and invalid pagination return HTTP 400. No current geographic coverage is attached to historical records.

Example: Neoenergia Brasília B1 conventional residential tariff on 1 June 2024:

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/historico?cnpj=07522669000192&data=2024-06-01&classe=Residencial&subclasse=Residencial&subgrupo=B1&modalidade=Convencional'
```

Example from the official dataset collected on 28 December 2026:

<details>
<summary><strong>View JSON — historical tariff lookup</strong></summary>

```json
{
  "sucesso": true,
  "dados": [
    {
      "distribuidora": "Neoenergia Brasília",
      "cnpj": "07522669000192",
      "classe": "Residencial",
      "subclasse": "Residencial",
      "subgrupo": "B1",
      "modalidade": "Convencional",
      "posto": "Não se aplica",
      "unidade": "R$/kWh",
      "te": 0.41294,
      "tusd": 0.35326,
      "inicio_vigencia": "2023-10-22",
      "fim_vigencia": "2024-10-21",
      "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.276, DE 17 DE OUTUBRO DE 2023"
    }
  ],
  "situacao": "encontrado",
  "paginacao": {"pagina": 1, "limite": 50, "total": 1, "total_paginas": 1},
  "fonte": {
    "url": "https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4/download/tarifas-homologadas-distribuidoras-energia-eletrica.csv",
    "data_coleta": "2026-12-28",
    "data_geracao": "2026-12-28",
    "vigencia_em": "2024-06-01",
    "primeira_vigencia_observada": "2010-02-03",
    "ultima_vigencia_observada": "2027-12-11",
    "registros_historicos": 90416
  }
}
```

</details>

- **Source:** [ANEEL application tariff dataset](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), [data dictionary](https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/2d3478e0-8aa0-4cd4-81a7-5f8967cd8804/download/dd-tarifas-por-distribuidora.pdf), [example homologating resolution 3.276/2023](https://www2.aneel.gov.br/cedoc/reh20233276.pdf). Each record retains its source resolution.
- **Units and coverage:** same ordinary application tariff filters as the advanced current search; TE and TUSD from R$/MWh are divided by 1,000; R$/kW demand rates are unchanged. Includes negative official tariff components where published; excludes special-detail categories, economic-base rates, generation and unsupported units. Does not calculate final bills, flags, taxes, minimum charges, discounts or eligibility.
- **Historical coverage:** 90,416 distinct qualifying records across 115 CNPJs in the 28 December 2026 capture. Earliest and latest observed validity are global dataset boundaries, not a guarantee of continuous coverage for any distributor. Records with future end dates can exist, but future query dates are rejected. The dataset's latest published revision is used; the API does not recreate what was known on a past publication date.
- **Missing and overlapping records:** HTTP 200 with an empty list and `situacao` equal to `cnpj_sem_registros`, `sem_vigencia_na_data` or `sem_correspondencia_aos_filtros` when no qualifying data exists; this is not a zero tariff. A page beyond the results is empty with the original total. Exact duplicate records are removed, distinct overlapping records/resolutions are preserved and not arbitrarily selected or added together. Filter and inspect resolution and validity before using any result.
- **Freshness:** the historical index is built from the same bounded daily official CSV stream used by the advanced current tariff cache. It does not download data per request. Incomplete/invalid or substantially regressed imports are rejected; a previous validated in-memory index is retained for up to seven days. At startup, a compressed, validated official capture (`data/tarifas-historicas-snapshot.txt`) is accepted only if collected within seven days; the daily live import replaces it atomically. If neither a fresh capture nor a complete live import is available, the historical endpoint returns HTTP 503 with `Retry-After: 60`. Current tariff endpoints retain their separate fallback. The existing scheduler retries failed imports. Refresh the committed historical capture as part of maintenance using `node scripts/updateHistoricalTariffSnapshot.js` and review the official generation date, coverage, record count and round-trip validation before committing.
- **Headers:** `X-Tariff-Source` is `aneel-csv` (live import) or `aneel-snapshot` (validated startup capture); `X-Tariff-Data-Date` reports the actual collection date. No modifications to existing endpoints or tariffs.

## Historical tariff evolution by period

`GET /tarifas/evolucao` returns a chronological series of official TE/TUSD validity intervals intersecting a requested inclusive date range. It reuses the historical tariff index and requires a single CNPJ and all six tariff dimensions, so incomparable categories or units never mix.

| Parameter | Required | Description |
|---|---|---|
| `cnpj` | Yes | Exact 14-digit CNPJ or standard formatted CNPJ |
| `data_inicio`, `data_fim` | Yes | Inclusive ISO dates YYYY-MM-DD; start ≤ end; neither can be future (Brasília time) |
| `classe`, `subclasse`, `subgrupo`, `modalidade`, `posto` | Yes | Exact official labels, case/accent insensitive (including `Não se aplica` when applicable) |
| `unidade` | Yes | `R$/kWh` or `R$/kW` |
| `pagina`, `limite` | No | Integers, defaults 1 and 50; maxima 10000 and 100 |

Example: Neoenergia Brasília, conventional residential B1, from 1 June 2024 to 31 May 2025.

```bash
curl -G 'https://tarifas-energia-api.onrender.com/tarifas/evolucao' \
  --data-urlencode 'cnpj=07522669000192' \
  --data-urlencode 'data_inicio=2024-06-01' \
  --data-urlencode 'data_fim=2025-05-31' \
  --data-urlencode 'classe=Residencial' \
  --data-urlencode 'subclasse=Residencial' \
  --data-urlencode 'subgrupo=B1' \
  --data-urlencode 'modalidade=Convencional' \
  --data-urlencode 'posto=Não se aplica' \
  --data-urlencode 'unidade=R$/kWh'
```

Example response from the official 28 December 2026 capture:

<details>
<summary><strong>View JSON — tariff evolution</strong></summary>

```json
{
  "sucesso": true,
  "dados": [
    {
      "distribuidora": "Neoenergia Brasília",
      "cnpj": "07522669000192",
      "classe": "Residencial",
      "subclasse": "Residencial",
      "subgrupo": "B1",
      "modalidade": "Convencional",
      "posto": "Não se aplica",
      "unidade": "R$/kWh",
      "te": 0.41294,
      "tusd": 0.35326,
      "inicio_vigencia": "2023-10-22",
      "fim_vigencia": "2024-10-21",
      "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.276, DE 17 DE OUTUBRO DE 2023",
      "inicio_intervalo": "2024-06-01",
      "fim_intervalo": "2024-10-21"
    },
    {
      "distribuidora": "Neoenergia Brasília",
      "cnpj": "07522669000192",
      "classe": "Residencial",
      "subclasse": "Residencial",
      "subgrupo": "B1",
      "modalidade": "Convencional",
      "posto": "Não se aplica",
      "unidade": "R$/kWh",
      "te": 0.39062,
      "tusd": 0.35274,
      "inicio_vigencia": "2024-10-22",
      "fim_vigencia": "2025-10-21",
      "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.406, DE 18 DE OUTUBRO DE 2024",
      "inicio_intervalo": "2024-10-22",
      "fim_intervalo": "2025-05-31"
    }
  ],
  "situacao": "encontrado",
  "intervalo": {
    "data_inicio": "2024-06-01",
    "data_fim": "2025-05-31"
  },
  "cobertura": {
    "dias_solicitados": 365,
    "dias_sem_registro": 0,
    "dias_com_um_registro": 365,
    "dias_com_multiplos_registros": 0,
    "lacunas": [],
    "sobreposicoes": []
  },
  "paginacao": {
    "pagina": 1,
    "limite": 50,
    "total": 2,
    "total_paginas": 1
  },
  "fonte": {
    "url": "https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4/download/tarifas-homologadas-distribuidoras-energia-eletrica.csv",
    "data_coleta": "2026-12-28",
    "data_geracao": "2026-12-28",
    "primeira_vigencia_observada": "2010-02-03",
    "ultima_vigencia_observada": "2027-12-11",
    "registros_historicos": 90416
  }
}
```

</details>

- **Intervals:** preserve original `inicio_vigencia`, `fim_vigencia`, and resolution; `inicio_intervalo` and `fim_intervalo` are clipped to the requested window. Sort by clipped start/end then canonical record; pagination covers records, not calendar days.
- **Coverage:** calculated across the full filtered window before pagination. `dias_sem_registro`, `dias_com_um_registro`, and `dias_com_multiplos_registros` partition all requested days; `lacunas` and `sobreposicoes` list contiguous inclusive date ranges. Multiple distinct official records, even with equal amounts, are preserved rather than selecting an arbitrary resolution. Missing days are not zero tariffs and overlapping records must not be added. No interpolation, averaging, inferred rates or percentage change is performed.
- **HTTP 200:** `encontrado` or an empty result with `cnpj_sem_registros`, `sem_correspondencia_aos_filtros`, or `sem_vigencia_no_intervalo`. Pages beyond the results are empty but retain coverage and totals. **HTTP 400:** missing, malformed, repeated or unsupported input, invalid dates/units/pagination. **HTTP 503:** historical index unavailable/expired, `Retry-After: 60`.
- **Source and units:** same [ANEEL application tariff dataset](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), coverage, signed TE/TUSD units, seven-day freshness rules, daily import and validated startup capture as the historical endpoint. Response includes source dates, observed dataset boundaries and `X-Tariff-Source`/`X-Tariff-Data-Date`. No download per request and no final bill, taxes, flags or geographic inference. Existing endpoints are unchanged.

## Comparable tariffs across distributors

`GET /tarifas/comparacao` compares official application tariffs at one inclusive validity date, using the same historical index for all requested distributors. All parameters below are required, with one value per parameter:

| Parameter | Meaning |
|---|---|
| `cnpjs` | 2–10 distinct comma-separated CNPJs, 14 digits or standard punctuation; duplicates after normalization rejected |
| `data` | Valid non-future date (YYYY-MM-DD, Brasília) |
| `classe`, `subclasse`, `subgrupo` | Exact class, subclass and subgroup |
| `modalidade`, `posto` | Exact tariff modality and time-of-use period |
| `unidade` | R$/kWh or R$/kW |

Text filters ignore case and accents. Unknown/repeated parameters, malformed lists, invalid dates and missing dimensions return HTTP 400. No pagination or implicit defaults; the result order follows the input CNPJs.

Example: residential B1 conventional tariffs for Neoenergia Brasília and Âmbar Roraima on 1 January 2025.

```bash
curl -G 'https://tarifas-energia-api.onrender.com/tarifas/comparacao' \
  --data-urlencode 'cnpjs=07522669000192,02341470000144' \
  --data-urlencode 'data=2025-01-01' \
  --data-urlencode 'classe=Residencial' \
  --data-urlencode 'subclasse=Residencial' \
  --data-urlencode 'subgrupo=B1' \
  --data-urlencode 'modalidade=Convencional' \
  --data-urlencode 'posto=Não se aplica' \
  --data-urlencode 'unidade=R$/kWh'
```

Example response from the 28 December 2026 official capture (source dates may change):

<details>
<summary><strong>View JSON — distributor comparison</strong></summary>

```json
{
  "sucesso": true,
  "dados": [
    {
      "cnpj": "07522669000192",
      "situacao": "encontrado",
      "registros_correspondentes": 1,
      "tarifa": {
        "distribuidora": "Neoenergia Brasília",
        "cnpj": "07522669000192",
        "classe": "Residencial",
        "subclasse": "Residencial",
        "subgrupo": "B1",
        "modalidade": "Convencional",
        "posto": "Não se aplica",
        "unidade": "R$/kWh",
        "te": 0.39062,
        "tusd": 0.35274,
        "inicio_vigencia": "2024-10-22",
        "fim_vigencia": "2025-10-21",
        "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.406, DE 18 DE OUTUBRO DE 2024"
      },
      "te_tusd": 0.74336
    },
    {
      "cnpj": "02341470000144",
      "situacao": "encontrado",
      "registros_correspondentes": 1,
      "tarifa": {
        "distribuidora": "Âmbar Roraima",
        "cnpj": "02341470000144",
        "classe": "Residencial",
        "subclasse": "Residencial",
        "subgrupo": "B1",
        "modalidade": "Convencional",
        "posto": "Não se aplica",
        "unidade": "R$/kWh",
        "te": 0.3202,
        "tusd": 0.34041,
        "inicio_vigencia": "2024-01-25",
        "fim_vigencia": "2025-01-24",
        "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.309, DE 23 DE JANEIRO DE 2024"
      },
      "te_tusd": 0.66061
    }
  ],
  "comparacao_completa": true,
  "resumo": {
    "solicitadas": 2,
    "com_tarifa_unica": 2,
    "sem_registro": 0,
    "ambiguas": 0
  },
  "fonte": {
    "url": "https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4/download/tarifas-homologadas-distribuidoras-energia-eletrica.csv",
    "data_coleta": "2026-12-28",
    "data_geracao": "2026-12-28",
    "vigencia_em": "2025-01-01",
    "primeira_vigencia_observada": "2010-02-03",
    "ultima_vigencia_observada": "2027-12-11",
    "registros_historicos": 90416
  }
}
```

</details>

- **HTTP 200:** one entry per requested CNPJ. `encontrado` means exactly one matching row; `te_tusd` is the signed sum of official TE and TUSD rounded to eight decimal places in the requested unit. Missing rows report `cnpj_sem_registros`, `sem_vigencia_na_data` or `sem_correspondencia_aos_filtros`. Multiple distinct matches report `multiplos_registros`; inspect the historical endpoint for all candidates. Missing and ambiguous entries have null `tarifa` and `te_tusd`, never a guessed rate. `comparacao_completa` is true only when every requested CNPJ has exactly one match.
- **HTTP 503:** historical cache unavailable or older than seven calendar days; `Retry-After: 60`. The same official [ANEEL application tariff dataset](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), daily refresh, startup snapshot, source metadata and provenance headers as the historical endpoint are used. No download per request.
- **Limitations:** informative comparison of regulated components only, not a ranking, final electricity bill, taxes, flags, subsidies, actual consumption or recommendation to change distributor. No eligibility or territorial coverage is inferred. Different categories and units cannot be mixed within a request. Existing endpoints remain unchanged.

## Metered energy analysis

POST `/tarifas/consumo/medicoes` and MCP tool `analyze_energy_measurements` accept actual energy measured by the client (not rated power or cumulative readings), using the official conventional residential B1 tariff effective on each local date, plus the official flag when applicable.

| Field | Rules |
|---|---|
| `cnpj` | Distributor CNPJ |
| `bandeira_aplicavel` | Required boolean; true when the official flag applies |
| `fuso_horario` | Supported Brazilian IANA time zone; default America/Sao_Paulo (list in Swagger) |
| `medicoes` | 1–50 intervals, at most 31 distinct dates and 1,000,000,000 Wh total |
| `dispositivo` | 1–64 ASCII letters/digits, dot, underscore, colon or hyphen |
| `inicio`, `fim` | ISO 8601 with seconds and explicit offset or Z; up to 3 fractional digits |
| `consumo_wh` | Non-negative integer Wh |

Each half-open interval [start, end) must fit a single local calendar date in the selected zone; ending exactly at midnight is valid. Split cross-midnight intervals only when actual subinterval readings are available. Duplicate and overlapping intervals for the same device, future timestamps and invalid fields return 400. Different devices may overlap in time: sum independent meters only, never both a main meter and its submeters.

```bash
curl -X POST 'https://tarifas-energia-api.onrender.com/tarifas/consumo/medicoes' \
  -H 'Content-Type: application/json' \
  -d '{"cnpj":"07522669000192","bandeira_aplicavel":true,"fuso_horario":"America/Sao_Paulo","medicoes":[{"dispositivo":"ar","inicio":"2025-08-01T08:00:00-03:00","fim":"2025-08-01T10:00:00-03:00","consumo_wh":1800},{"dispositivo":"ar","inicio":"2025-08-01T10:00:00-03:00","fim":"2025-08-01T12:00:00-03:00","consumo_wh":2400},{"dispositivo":"ar","inicio":"2025-08-01T12:00:00-03:00","fim":"2025-08-01T14:00:00-03:00","consumo_wh":2600},{"dispositivo":"ar","inicio":"2025-08-01T14:00:00-03:00","fim":"2025-08-01T16:00:00-03:00","consumo_wh":2200}]}'
```

Historical reference (Neoenergia Brasília, 2025-08-01): TE 0.39062 + TUSD 0.35274 + red tier 2 flag 0.07877 = BRL 0.82213/kWh ([REH 3406/2024](https://www2.aneel.gov.br/cedoc/reh20243406ti.pdf), [ANEEL flags](https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42)). Example: 9 kWh, **BRL 7.40**; interval costs BRL 1.48, 1.97, 2.14 and 1.81. Values round independently; adjustments reconcile interval/device sums with the total.

Response includes `estimativa_completa`, total Wh/kWh, descending device usage ranking (ties by ID), shares, readings in input order with reference dates and UTC timestamps, tariff/flag and sources in `referencias`. A missing or ambiguous required reference makes aggregate cost null; physical readings and available individual estimates remain. Snapshot unavailable: 503; invalid body: 400; wrong media: 415. No gap filling, extrapolation, telemetry storage, direct device connection or remote control. Use non-sensitive IDs. Excludes taxes, availability, public lighting and other charges; not a final bill.

Possible integrations: ESP32, Shelly, Sonoff, Home Assistant and custom dashboards, by adapting their readings to the JSON above. Try it in [Swagger](https://tarifas-energia-api.onrender.com/docs).

## Multi-equipment consumption profile

POST `/tarifas/consumo/equipamentos` estimates a residential conventional B1 profile based on one distributor, reference date and optional official flag. The MCP tool `estimate_equipment_profile` accepts the same JSON. It does not collect telemetry, infer device power, or control equipment.

| Input | Rule |
|---|---|
| `cnpj`, `data` | Exact distributor CNPJ and non-future reference date YYYY-MM-DD |
| `bandeira_aplicavel` | Boolean: true includes official flag when applicable; false excludes it (not an eligibility decision) |
| `equipamentos` | Array of 1–50 groups; monthly total at most 1,000,000 kWh |
| Group `id`, `nome` | Unique ASCII ID (1–64, letters/digits/dot/underscore/colon/hyphen), label 1–80 without control characters or surrounding spaces; use non-sensitive names |
| `quantidade`, `dias` | JSON integer 1–1000 units, 1–31 operating days per assumed month |
| `potencia_w`, `horas_por_dia` | Decimal strings, 0–100000 W and 0–24 h, up to three decimal places; average power per unit |

Example: two 900 W air conditioners operating 4 h/day and one 5,500 W shower operating 0.5 h/day for 30 days.

```bash
curl -X POST 'https://tarifas-energia-api.onrender.com/tarifas/consumo/equipamentos' \
  -H 'Content-Type: application/json' \
  -d '{"cnpj":"07522669000192","data":"2025-08-01","bandeira_aplicavel":true,"equipamentos":[{"id":"chuveiro","nome":"Chuveiro","quantidade":1,"potencia_w":"5500","horas_por_dia":"0.5","dias":30},{"id":"ar","nome":"Ar-condicionado","quantidade":2,"potencia_w":"900","horas_por_dia":"4","dias":30}]}'
```

On the historical ANEEL reference of 2025-08-01 (Neoenergia Brasília, [REH 3406/2024](https://www2.aneel.gov.br/cedoc/reh20243406ti.pdf), [flag dataset](https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42)), TE + TUSD + red tier 2 = BRL 0.82213/kWh.

| Rank | Equipment group | Monthly kWh | Share | Monthly cost |
|---|---|---:|---:|---:|
| 1 | Air conditioners (2 units) | 216 | 72.36% | BRL 177.58 |
| 2 | Shower | 82.5 | 27.64% | BRL 67.83 |
| Total | 3 units | 298.5 | 100% | BRL 245.41 |

Annual projection: 3,582 kWh and BRL 2,944.87. Each item's monthly kWh = quantity × average watts × hours/day × days / 1000. Annual values repeat 12 identical months at the reference price; no forecast. Ranking is by group consumption (ties preserve input order); shares are rounded separately and may not sum to exactly 100%. If zero total, shares and largest consumer ID are null. Costs are independently rounded to cents; monthly and annual rounding adjustments reconcile totals to the sum of group costs. If tariff or requested flag is missing, invalid or ambiguous, costs and adjustments are null but physical estimates and ranking remain available. Snapshot unavailable: HTTP 503; invalid body: 400; wrong media: 415. Response includes full tariff/flag provenance, `estimativa_completa`, totals, sorted `equipamentos`, and `maior_consumidor_id`. Not a final bill: excludes taxes, availability charge, public lighting and other charges. See [Swagger](https://tarifas-energia-api.onrender.com/docs) for details.

## Energy savings and payback

Compare equipment replacements or changed usage with one official residential conventional B1 tariff (same CNPJ and reference date). Use POST `/tarifas/simulacao/economia` for savings only or POST `/tarifas/simulacao/retorno` with the incremental purchase/installation cost. Both are read-only. The same request is available in MCP as `simulate_energy_savings` (investment optional).

| Input | Rule |
|---|---|
| `cnpj`, `data` | Exact distributor CNPJ and non-future YYYY-MM-DD reference date |
| `dias` | JSON integer 1–31; common assumed monthly operating period |
| `atual`, `proposto` | Each object has only `potencia_w` (0–100000 W) and `horas_por_dia` (0–24), decimal strings with up to 3 digits after the dot |
| `bandeira_aplicavel` | JSON boolean; true includes the official flag for the reference month when applicable; false excludes it, not a determination of eligibility |
| `investimento_reais` | Required only on the payback endpoint (0–10000000 BRL, decimal string up to 2 decimal places) |

Example: compare a 1,500 W device with a 900 W device, six hours daily for 30 days, with BRL 600 incremental investment. To test savings only, change the endpoint to `economia` and omit `investimento_reais`.

```bash
curl -X POST 'https://tarifas-energia-api.onrender.com/tarifas/simulacao/retorno' \
  -H 'Content-Type: application/json' \
  -d '{"cnpj":"07522669000192","data":"2025-08-01","dias":30,"bandeira_aplicavel":true,"atual":{"potencia_w":"1500","horas_por_dia":"6"},"proposto":{"potencia_w":"900","horas_por_dia":"6"},"investimento_reais":"600"}'
```

Using the historical reference (Neoenergia Brasília, 2025-08-01; [ANEEL REH 3406/2024, table 2](https://www2.aneel.gov.br/cedoc/reh20243406ti.pdf) and [official flag data](https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42)): TE 0.39062 + TUSD 0.35274 + red tier 2 0.07877 = BRL 0.82213/kWh. Current: 270 kWh, BRL 221.98; proposed: 162 kWh, BRL 133.19. Savings: 108 kWh (40%), BRL 88.79/month and BRL 1,065.48/year; simple payback 6.76 months.

Energy = watts × hours/day × days / 1000. Savings are signed (current minus proposed); annual savings repeat the specified monthly period 12 times at a fixed reference price, not a forecast. Payback divides incremental investment by unrounded monthly savings; zero or negative savings yield null payback. Zero baseline or ratios beyond safe numeric precision yield null percentage; payback beyond precision reports `fora_limite_numerico`. Money is independently rounded half away from zero to cents (annual need not equal 12 × displayed monthly amount). If the tariff or requested flag is missing, invalid (including negative components), or ambiguous, monetary estimates remain null while physical consumption remains available. Missing/expired snapshot returns HTTP 503; invalid input 400; wrong content type 415. The response includes source metadata, tariff, flag and its provenance, scenarios, savings and optional payback. No taxes, minimum availability charge, public lighting, discounts, financing, maintenance, depreciation or other charges; not a final bill or investment guarantee.

Use cases: IoT/smart home efficiency, appliance comparisons, energy dashboards and AI assistants. [Full JSON response and schemas in Swagger](https://tarifas-energia-api.onrender.com/docs).

## Equipment consumption calculator

`GET /tarifas/consumo/equipamento` estimates one appliance's consumption from explicit average active power and usage, and estimates only the regulated TE + TUSD cost at one reference date. It uses the exact CNPJ and the conventional residential B1 tariff (class/subclass Residencial, no time-of-use band, R$/kWh), from the official historical tariff cache.

| Required query parameter | Meaning |
|---|---|
| `cnpj` | Distributor CNPJ, 14 digits or standard mask |
| `data` | Non-future validity date, YYYY-MM-DD (Brasília) |
| `potencia_w` | Average active power in watts, 0–100000, at most 3 decimal places |
| `horas_por_dia` | Hours of use per day, 0–24, at most 3 decimal places |
| `dias` | Usage days, integer 1–31 |

Use a decimal point, no exponential notation, and one value per parameter. No appliance wattage is assumed; use the measured average or supply an approximation explicitly. Calculation: kWh = watts × hours/day × days / 1000; estimated BRL = kWh × (TE + TUSD), rounded to cents only at the end (half away from zero).

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/consumo/equipamento?cnpj=07522669000192&data=2025-01-01&potencia_w=1200&horas_por_dia=8&dias=30'
```

In the official snapshot collected on 2026-12-28, the historical reference has TE 0.39062 and TUSD 0.35274 R$/kWh (REH 3.406/2024). The example yields 288 kWh and BRL 214.09. The response includes `estimativa_completa`, `dados` (submitted values, consumption, match count/status, original tariff, summed rate, estimated cost and currency), `metodologia` and `fonte` (source, collection and validity dates). See the [full response schema and example](https://tarifas-energia-api.onrender.com/docs).

- **200:** valid input; exact single matching tariff yields the estimate. Missing or competing rates retain the calculated consumption but return null for tariff, summed rate and cost, including for zero consumption.
- **400:** missing, repeated, malformed, unsupported or out-of-range query parameters.
- **503:** missing, expired or future-dated cache; retry after 60 seconds. No request refreshes the cache.
- **Limitations:** a single reference tariff applies to the full usage estimate; days are not a dated billing cycle. No flags, taxes, minimum consumption charges, demand charges, discounts or other charges; not a final bill. Actual power and usage may vary. Source: [ANEEL application tariffs](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica).

## Monthly consumption projection

`GET /tarifas/consumo/projecao` extrapolates cumulative consumption measured from the beginning of the billing cycle assuming a constant daily average. Suitable, for example, for IoT meters and apps tracking consumption during a cycle. It is not a statistical forecast.

| Required query parameter | Meaning |
|---|---|
| `cnpj` | Exact distributor CNPJ, 14 digits or standard mask |
| `data` | Non-future tariff reference date, YYYY-MM-DD (Brasília) |
| `inicio_ciclo` | First complete day of the cycle and observation |
| `fim_ciclo` | Last day of cycle, inclusive; may be in the future |
| `fim_observacao` | Last complete observed day, inclusive, inside the cycle and not in the future |
| `consumo_kwh` | Cumulative observed consumption in kWh from cycle start to observation end, 0–1000000, up to three decimal places |

All dates are YYYY-MM-DD and inclusive. Cycle length is 1–62 days (API limit, not a regulatory rule). Use a decimal point, no exponential notation and one value per parameter. Example: 100 kWh in 10 days of a 31-day January 2025 cycle.

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/consumo/projecao?cnpj=07522669000192&data=2025-01-01&inicio_ciclo=2025-01-01&fim_ciclo=2025-01-31&fim_observacao=2025-01-10&consumo_kwh=100'
```

Using the official snapshot of 2026-12-28: 10 kWh/day, 21 remaining days, 310 projected kWh and BRL 230.44 (TE 0.39062 + TUSD 0.35274 R$/kWh; REH 3.406/2024). The response includes `estimativa_completa`, `dados` (dates, day counts, observed kWh, `media_diaria_kwh`, `consumo_projetado_kwh`, status, match count, original tariff, `te_tusd`, `valor_estimado` and currency), `metodologia` and `fonte`. See the [full JSON example and schema in Swagger](https://tarifas-energia-api.onrender.com/docs).

- **Method:** average = observed kWh / observed days; projection = average × cycle days. Displayed daily average and projected kWh are rounded to three decimals; BRL to cents, half away from zero. Cost uses the unrounded ratio.
- **200:** exact conventional residential B1 tariff in R$/kWh at reference date. Missing or ambiguous rates retain the projection and return null tariff, summed rate and cost, even for zero consumption.
- **400:** missing, duplicate, invalid, unknown or out-of-range parameter.
- **503:** unavailable, expired or future-dated historical cache; `Retry-After: 60`. Does not force a refresh.
- **Limits:** assumes constant daily consumption and one reference tariff for the entire cycle; does not forecast future rates or consumption changes. No tariff flags, taxes, minimum consumption, discounts or other charges; not a final bill. When observation covers the entire cycle, projected equals observed consumption. Source: [ANEEL application tariffs](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica).

## Detailed residential tariff estimate

`GET /tarifas/consumo/residencial` calculates separate regulated components in BRL for a conventional residential B1 unit at one reference date. It is an estimate of supplied consumption, not a bill or forecast. The caller must confirm tariff-flag applicability (e.g., an eligible unit connected to the National Interconnected System); applicability is not inferred from CNPJ.

| Required query parameter | Meaning |
|---|---|
| `cnpj` | Exact distributor CNPJ, 14 digits or standard mask |
| `data` | Valid non-future YYYY-MM-DD (Brasília); selects tariff and flag month |
| `consumo_kwh` | Supplied consumption in kWh, 0–1000000, up to three decimal places, decimal point |
| `bandeira_aplicavel` | Literal text `true` only if the unit is subject to the flag; otherwise do not use this simulation |

One value per parameter, no exponential notation. Fixed dimensions: class/subclass Residencial, subgroup B1, conventional modality, no time-of-use band, R$/kWh. Verifiable historical example: 300 kWh for Neoenergia Brasília on 2025-08-01.

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/consumo/residencial?cnpj=07522669000192&data=2025-08-01&consumo_kwh=300&bandeira_aplicavel=true'
```

| Component | BRL/kWh | Amount (BRL) |
|---|---:|---:|
| TE | 0.39062 | 117.19 |
| TUSD | 0.35274 | 105.82 |
| Red flag tier 2 | 0.07877 | 23.63 |
| Total | 0.82213 | 246.64 |

Example sources: [REH 3.406/2024, table 2](https://www2.aneel.gov.br/cedoc/reh20243406ti.pdf), conventional B1 tariff, and [official ANEEL flag activation](https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42), August 2025 (BRL 78.77/MWh = BRL 0.07877/kWh). Response: `estimativa_completa`, `dados` with original tariff, flag, components `valor_te`, `valor_tusd`, `valor_bandeira`, `tarifa_total_kwh`, `valor_estimado`, `ajuste_arredondamento`, source statuses, currency, `metodologia`, `fonte` and `fonte_bandeira` (month, URL, origin). See [full JSON and schema in Swagger](https://tarifas-energia-api.onrender.com/docs).

- **Method:** consumption × each rate and consumption × sum of rates, using fixed-point integer arithmetic; each monetary amount and total rounded independently to cents (half away from zero). `ajuste_arredondamento` is total minus sum of displayed components, possibly ±BRL 0.01; not a charge.
- **200:** known components remain available if tariff or flag is missing, invalid or ambiguous; total, total rate and adjustment are null when incomplete, even at zero consumption. Verified green is zero; missing month is not green. Official activation records take precedence over exact-month official announcements once effective; no future months inferred.
- **400:** missing, duplicate, malformed, unknown, out-of-range or unconfirmed applicability.
- **503:** unavailable, expired or future-dated historical tariff cache; `Retry-After: 60`. Does not force refresh.
- **Limits:** applies one reference date and month to all consumption, without proration across tariff changes or months. Excludes taxes, public lighting, minimum availability charges, subsidies, discounts, distributed-generation credits and other charges. No eligibility determination. Technical magnitude limit per rate component BRL 1,000,000/kWh prevents loss of precision for corrupt data; not a regulatory limit. Flag data comes from the API's maintained official history; origin and month are returned without inventing a collection date. The existing `POST /distribuidoras/projecao` contract is unchanged.

## White tariff simulation

`GET /tarifas/simulacao/branca` is a read-only comparison of the white time-of-use tariff and standard conventional tariff for the same user-supplied consumption, distributor, category and validity date.

| Parameter (all required) | Meaning |
|---|---|
| `cnpj` | One exact distributor CNPJ (14 digits or standard punctuation) |
| `data` | Non-future reference date (YYYY-MM-DD, Brasília) |
| `classe`, `subclasse`, `subgrupo` | Exact category; subgroups B1, B2 or B3 |
| `ponta_kwh`, `intermediario_kwh`, `fora_ponta_kwh` | Explicit consumption per period, in kWh, 0–1,000,000 each, up to three decimal places using a dot; total must be positive |

All parameters accept one value only. The caller must allocate consumption to the correct distributor-specific periods, including weekends and national holidays as described by [ANEEL](https://www.gov.br/aneel/pt-br/assuntos/tarifas/tarifa-branca). No hourly schedule or eligibility is inferred. The fixed unit is R$/kWh. The historical index must contain exactly one matching `Branca` row for each of `Ponta`, `Intermediário`, `Fora ponta`, and one `Convencional` row for `Não se aplica`, including when a period has zero consumption.

Example: 300 kWh for Neoenergia Brasília, B1 residential conventional versus white tariff, as of 1 January 2025.

```bash
curl -G 'https://tarifas-energia-api.onrender.com/tarifas/simulacao/branca' \
  --data-urlencode 'cnpj=07522669000192' \
  --data-urlencode 'data=2025-01-01' \
  --data-urlencode 'classe=Residencial' \
  --data-urlencode 'subclasse=Residencial' \
  --data-urlencode 'subgrupo=B1' \
  --data-urlencode 'ponta_kwh=30' \
  --data-urlencode 'intermediario_kwh=30' \
  --data-urlencode 'fora_ponta_kwh=240'
```

Example response using the official capture of 28 December 2026 (source dates may change):

<details>
<summary><strong>View JSON — white tariff simulation</strong></summary>

```json
{
  "sucesso": true,
  "simulacao_completa": true,
  "consumo_total_kwh": 300,
  "postos": [
    {
      "posto": "ponta",
      "consumo_kwh": 30,
      "situacao": "encontrado",
      "registros_correspondentes": 1,
      "tarifa": {
        "distribuidora": "Neoenergia Brasília",
        "cnpj": "07522669000192",
        "classe": "Residencial",
        "subclasse": "Residencial",
        "subgrupo": "B1",
        "modalidade": "Branca",
        "posto": "Ponta",
        "unidade": "R$/kWh",
        "te": 0.60708,
        "tusd": 0.65422,
        "inicio_vigencia": "2024-10-22",
        "fim_vigencia": "2025-10-21",
        "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.406, DE 18 DE OUTUBRO DE 2024"
      },
      "te_tusd": 1.2613
    },
    {
      "posto": "intermediario",
      "consumo_kwh": 30,
      "situacao": "encontrado",
      "registros_correspondentes": 1,
      "tarifa": {
        "distribuidora": "Neoenergia Brasília",
        "cnpj": "07522669000192",
        "classe": "Residencial",
        "subclasse": "Residencial",
        "subgrupo": "B1",
        "modalidade": "Branca",
        "posto": "Intermediário",
        "unidade": "R$/kWh",
        "te": 0.37094,
        "tusd": 0.46269,
        "inicio_vigencia": "2024-10-22",
        "fim_vigencia": "2025-10-21",
        "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.406, DE 18 DE OUTUBRO DE 2024"
      },
      "te_tusd": 0.83363
    },
    {
      "posto": "fora_ponta",
      "consumo_kwh": 240,
      "situacao": "encontrado",
      "registros_correspondentes": 1,
      "tarifa": {
        "distribuidora": "Neoenergia Brasília",
        "cnpj": "07522669000192",
        "classe": "Residencial",
        "subclasse": "Residencial",
        "subgrupo": "B1",
        "modalidade": "Branca",
        "posto": "Fora ponta",
        "unidade": "R$/kWh",
        "te": 0.37094,
        "tusd": 0.27116,
        "inicio_vigencia": "2024-10-22",
        "fim_vigencia": "2025-10-21",
        "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.406, DE 18 DE OUTUBRO DE 2024"
      },
      "te_tusd": 0.6421
    }
  ],
  "tarifa_convencional": {
    "situacao": "encontrado",
    "registros_correspondentes": 1,
    "tarifa": {
      "distribuidora": "Neoenergia Brasília",
      "cnpj": "07522669000192",
      "classe": "Residencial",
      "subclasse": "Residencial",
      "subgrupo": "B1",
      "modalidade": "Convencional",
      "posto": "Não se aplica",
      "unidade": "R$/kWh",
      "te": 0.39062,
      "tusd": 0.35274,
      "inicio_vigencia": "2024-10-22",
      "fim_vigencia": "2025-10-21",
      "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.406, DE 18 DE OUTUBRO DE 2024"
    },
    "te_tusd": 0.74336
  },
  "valores_estimados": {
    "branca": 216.95,
    "convencional": 223.01,
    "diferenca_convencional_menos_branca": 6.06,
    "moeda": "BRL"
  },
  "metodologia": "Consumo por posto × (TE + TUSD); convencional sobre o mesmo consumo total. Sem tributos, bandeiras ou demais cobranças.",
  "fonte": {
    "url": "https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4/download/tarifas-homologadas-distribuidoras-energia-eletrica.csv",
    "data_coleta": "2026-12-28",
    "data_geracao": "2026-12-28",
    "vigencia_em": "2025-01-01",
    "primeira_vigencia_observada": "2010-02-03",
    "ultima_vigencia_observada": "2027-12-11",
    "registros_historicos": 90416
  }
}
```

</details>

- **Calculation:** white = sum of kWh × (TE + TUSD) for all three periods; conventional = total kWh × (TE + TUSD) for the conventional rate. Both totals are rounded once to cents (half away from zero) using integer decimal arithmetic. The difference is conventional minus white using the two rounded totals; positive means lower estimated regulated components under white, negative means higher. It is not a prediction of final bill savings.
- **HTTP 200:** `simulacao_completa` is true only when all four rates are unique. Source rows, their resolution and validity, counts and individual statuses are retained. Missing/ambiguous rates use the same historical/ comparison status names; `multiplos_registros` indicates competing matches. In any incomplete case all three estimated monetary values are null, never guessed.
- **HTTP 400:** invalid/repeated/unknown parameters, missing values, invalid date, unsupported subgroup or consumption outside bounds. **HTTP 503:** historical cache unavailable or older than seven calendar days; `Retry-After: 60`.
- **Source:** same validated [ANEEL application tariff dataset](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), historical cache, daily refresh, startup capture and provenance headers as `/tarifas/historico`. No download per request. See [ANEEL time-of-use periods](https://www.gov.br/aneel/pt-br/assuntos/tarifas/entenda-a-tarifa/postos-tarifarios).
- **Limitations:** indicative regulated TE/TUSD only; no taxes, tariff flags, subsidies, minimum availability charge, public lighting, full billing-period proration, eligibility decision or recommendation to switch. All supplied consumption is evaluated at the requested date, not averaged across rate changes. Existing routes are unchanged.

## IoT integration and bounded batch tariff lookup

`POST /tarifas/lote` retrieves up to 20 exact historical/current-date tariff lookups in a single read-only request. It does not write device data, trigger a refresh or require an IoT account. It uses one existing historical snapshot per request; identical normalized tariff queries share one lookup within the batch.

Send `Content-Type: application/json` and a body containing only `consultas`, an array with 1–20 objects. Every object must contain exactly the following fields:

| Field | Meaning |
|---|---|
| `id` | Unique correlation label within this batch, 1–64 characters: letters, digits, dot, underscore, colon or hyphen |
| `cnpj` | Exact distributor CNPJ (14 digits or standard punctuation) |
| `data` | Non-future validity date (YYYY-MM-DD, Brasília) |
| `classe`, `subclasse`, `subgrupo` | Exact tariff category |
| `modalidade`, `posto` | Exact tariff modality and time-of-use period |
| `unidade` | R$/kWh or R$/kW, explicit for each item |

All fields are strings. No URL query parameters or extra body fields are accepted. Use non-sensitive labels, not serial numbers, credentials, addresses or personal data. CNPJs, dates, categories and units may differ across objects; they are never aggregated or compared implicitly. Text matching ignores case and accents.

Example: two fictional meter labels querying real official rates from Neoenergia Brasília and Âmbar Roraima on 1 January 2025.

```bash
curl -X POST 'https://tarifas-energia-api.onrender.com/tarifas/lote' \
  -H 'Content-Type: application/json' \
  --data-binary '{
  "consultas": [
    {
      "id": "medidor-df",
      "cnpj": "07522669000192",
      "data": "2025-01-01",
      "classe": "Residencial",
      "subclasse": "Residencial",
      "subgrupo": "B1",
      "modalidade": "Convencional",
      "posto": "Não se aplica",
      "unidade": "R$/kWh"
    },
    {
      "id": "medidor-rr",
      "cnpj": "02341470000144",
      "data": "2025-01-01",
      "classe": "Residencial",
      "subclasse": "Residencial",
      "subgrupo": "B1",
      "modalidade": "Convencional",
      "posto": "Não se aplica",
      "unidade": "R$/kWh"
    }
  ]
}'
```

Example response from the official 28 December 2026 capture (source dates may change):

<details>
<summary><strong>View JSON — batch tariff lookup</strong></summary>

```json
{
  "sucesso": true,
  "dados": [
    {
      "id": "medidor-df",
      "cnpj": "07522669000192",
      "data": "2025-01-01",
      "situacao": "encontrado",
      "registros_correspondentes": 1,
      "tarifa": {
        "distribuidora": "Neoenergia Brasília",
        "cnpj": "07522669000192",
        "classe": "Residencial",
        "subclasse": "Residencial",
        "subgrupo": "B1",
        "modalidade": "Convencional",
        "posto": "Não se aplica",
        "unidade": "R$/kWh",
        "te": 0.39062,
        "tusd": 0.35274,
        "inicio_vigencia": "2024-10-22",
        "fim_vigencia": "2025-10-21",
        "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.406, DE 18 DE OUTUBRO DE 2024"
      },
      "te_tusd": 0.74336
    },
    {
      "id": "medidor-rr",
      "cnpj": "02341470000144",
      "data": "2025-01-01",
      "situacao": "encontrado",
      "registros_correspondentes": 1,
      "tarifa": {
        "distribuidora": "Âmbar Roraima",
        "cnpj": "02341470000144",
        "classe": "Residencial",
        "subclasse": "Residencial",
        "subgrupo": "B1",
        "modalidade": "Convencional",
        "posto": "Não se aplica",
        "unidade": "R$/kWh",
        "te": 0.3202,
        "tusd": 0.34041,
        "inicio_vigencia": "2024-01-25",
        "fim_vigencia": "2025-01-24",
        "resolucao": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.309, DE 23 DE JANEIRO DE 2024"
      },
      "te_tusd": 0.66061
    }
  ],
  "lote_completo": true,
  "resumo": {
    "solicitadas": 2,
    "com_tarifa_unica": 2,
    "sem_registro": 0,
    "ambiguas": 0
  },
  "fonte": {
    "url": "https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4/download/tarifas-homologadas-distribuidoras-energia-eletrica.csv",
    "data_coleta": "2026-12-28",
    "data_geracao": "2026-12-28",
    "primeira_vigencia_observada": "2010-02-03",
    "ultima_vigencia_observada": "2027-12-11",
    "registros_historicos": 90416
  }
}
```

</details>

- **HTTP 200:** one result per item, in input order, preserving `id`, normalized CNPJ, date, status, resolution/validity (when unique), count and `te_tusd` (signed sum rounded to eight decimals in the requested unit). `lote_completo` is true only if all items have a unique rate. No valid record yields `cnpj_sem_registros`, `sem_vigencia_na_data` or `sem_correspondencia_aos_filtros`; competing records yield `multiplos_registros`. Missing or ambiguous items set `tarifa` and `te_tusd` to null; other valid items remain available. No inferred or averaged rates.
- **HTTP 400:** invalid/missing/extra fields, duplicate IDs, malformed JSON or an out-of-bounds batch; invalid input rejects the whole batch before lookup. **HTTP 415:** unsupported content type. **HTTP 413:** body exceeds the application's existing 100 KiB JSON parser limit. Parser-level errors may be non-JSON. **HTTP 503:** historical cache unavailable or expired; `Retry-After: 60`. Any valid request uses the same [ANEEL official application tariffs](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), source metadata and freshness rules as the historical endpoint. `X-Tariff-Source` and `X-Tariff-Data-Date` identify the snapshot shared by the batch.

### Example: IoT gateway (Node.js 22+)

Collect readings from an ESP32, Shelly, Sonoff or another meter through its supported local integration, then perform tariff lookups from a gateway or backend. This example uses already normalized interval readings and a historical date; the API does not communicate with or configure hardware. Replace the example inputs with verified interval consumption and the correct CNPJ/category/date. No vendor-specific SDK or secrets are needed.

```js
const endpoint = 'https://tarifas-energia-api.onrender.com/tarifas/lote';
// Example interval kWh readings from a local gateway, not cumulative counters.
const readings = [
  { id: 'medidor-df', cnpj: '07522669000192', kwh: 2.5 },
  { id: 'medidor-rr', cnpj: '02341470000144', kwh: 4 }
];
const category = {
  data: '2025-01-01', classe: 'Residencial', subclasse: 'Residencial',
  subgrupo: 'B1', modalidade: 'Convencional',
  posto: 'Não se aplica', unidade: 'R$/kWh'
};
const response = await fetch(endpoint, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    consultas: readings.map(({ id, cnpj }) => ({ id, cnpj, ...category }))
  }),
  signal: AbortSignal.timeout(15000)
});
if (!response.ok) {
  throw new Error(`HTTP ${response.status}; Retry-After: ${response.headers.get('Retry-After') ?? 'n/a'}`);
}
const result = await response.json();
const byId = new Map(readings.map(r => [r.id, r]));
for (const item of result.dados) {
  const reading = byId.get(item.id);
  if (item.situacao !== 'encontrado' || item.tarifa?.unidade !== 'R$/kWh' ||
      !reading || !Number.isFinite(reading.kwh) || reading.kwh < 0 ||
      !Number.isFinite(item.te_tusd)) {
    console.log(item.id, item.situacao, 'unavailable');
    continue;
  }
  console.log(item.id, (reading.kwh * item.te_tusd).toFixed(2), 'BRL (TE + TUSD only)');
}
```

**Integration guidance:** use HTTPS, group no more than 20 lookups, cache by exact CNPJ/category/unit and validity date, refresh periodically (e.g. daily) instead of requesting on every measurement, and apply bounded backoff respecting `Retry-After` after transient failures. Do not use cumulative readings as interval kWh, treat watts as kWh, or multiply kWh by R$/kW. Split consumption at rate changes; when using time-of-use data allocate intervals to the verified distributor-specific periods. Missing, ambiguous or expired results must remain unavailable, never zero-priced. The example's monetary amount is TE + TUSD only, not a final bill. There is no MQTT broker, telemetry persistence, automatic device discovery or hardware control; existing endpoints are unchanged.

## AI integration via Model Context Protocol (MCP)

The public read-only MCP server is available at **`https://tarifas-energia-api.onrender.com/mcp`**. Use a native client that supports remote Streamable HTTP (tested protocol version `2025-11-25` with the official TypeScript SDK 1.32.3). No API key is required. MCP uses JSON-RPC over HTTP POST, not REST query parameters; it shares the existing ANEEL snapshots and validation with the REST endpoints. There is no separate data store or cache refresh tool.

| MCP tool | Required arguments | Equivalent REST operation |
|---|---|---|
| `search_current_tariffs` | None; optional `uf`, `distribuidora`, dimensions and pagination | GET `/tarifas/filtro` |
| `get_historical_tariffs` | `cnpj`, `data`; optional dimensions and pagination | GET `/tarifas/historico` |
| `get_tariff_evolution` | `cnpj`, `data_inicio`, `data_fim`, all six dimensions; optional pagination | GET `/tarifas/evolucao` |
| `compare_distributors` | `cnpjs` (array of 2–10 distinct CNPJ strings), `data`, all six dimensions | GET `/tarifas/comparacao` |
| `simulate_white_tariff` | `cnpj`, `data`, `classe`, `subclasse`, `subgrupo` (B1/B2/B3), `ponta_kwh`, `intermediario_kwh`, `fora_ponta_kwh` | GET `/tarifas/simulacao/branca` |
| `estimate_equipment_profile` | `cnpj`, `data`, `bandeira_aplicavel`, `equipamentos` | POST `/tarifas/consumo/equipamentos` |
| `analyze_energy_measurements` | `cnpj`, `bandeira_aplicavel`, `medicoes` | POST `/tarifas/consumo/medicoes` |
| `simulate_energy_savings` | `cnpj`, `data`, `dias`, `bandeira_aplicavel`, `atual`, `proposto`; optional `investimento_reais` | POST `/tarifas/simulacao/economia` or `/tarifas/simulacao/retorno` |
| `batch_tariff_lookup` | `consultas` (array of 1–20 objects, each with unique `id`, `cnpj`, `data` and all six dimensions) | POST `/tarifas/lote` |

The six dimensions are `classe`, `subclasse`, `subgrupo`, `modalidade`, `posto`, `unidade` (R$/kWh or R$/kW). Dates use YYYY-MM-DD and cannot be future dates in Brasília. CNPJs are strings, preserving leading zeros. Pagination uses integers `pagina` (1–10000, default 1) and `limite` (1–20, default 20). White tariff consumption uses decimal strings, as in the REST example, not floating-point JSON numbers. See the corresponding REST sections for category matching, date range and consumption rules.

### Connect using the official SDK (Node.js)

From the project directory, after `npm ci`, run the following ES module:
```js
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const client = new Client({ name: 'energy-client', version: '1.0.0' });
try {
  await client.connect(new StreamableHTTPClientTransport(
    new URL('https://tarifas-energia-api.onrender.com/mcp')
  ));
  console.log((await client.listTools()).tools.map(tool => tool.name));
  const result = await client.callTool({
    name: 'compare_distributors',
    arguments: {
      cnpjs: ['07522669000192', '02341470000144'],
      data: '2025-01-01',
      classe: 'Residencial',
      subclasse: 'Residencial',
      subgrupo: 'B1',
      modalidade: 'Convencional',
      posto: 'Não se aplica',
      unidade: 'R$/kWh'
    }
  });
  if (result.isError) throw new Error(result.content[0].text);
  console.log(result.structuredContent);
} finally {
  await client.close();
}
```

The documented historical example returns TE + TUSD of 0.74336 and 0.66061 R$/kWh respectively; these are historical regulated components, not final bills. The result includes `fonte`, validity when applicable, and `origem_cache`. Ambiguous or missing matches remain unpriced, and stale or unavailable snapshots return a tool error rather than estimated data.

### Protocol and safety

For a raw handshake:
```bash
curl -X POST 'https://tarifas-energia-api.onrender.com/mcp' \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1.0.0"}}}'
```

The SDK handles initialization, initialized notification and tool discovery. Each request carries a single JSON-RPC message (no batches at transport level); use `batch_tariff_lookup` for multiple tariff queries. Subsequent requests use the negotiated `MCP-Protocol-Version` header. Stateless JSON responses; no session IDs, GET event stream, browser cross-origin access or DELETE session management. Requests with an unapproved Origin are rejected (403); only POST is supported (405). JSON body limit: 32 KiB, no compressed bodies (415), maximum eight concurrent requests per instance and a separate 40-request burst / 10 requests per second budget (429 with Retry-After), and a 128 KiB serialized tool-data limit (narrow filters or pages if exceeded). Tool arguments are strictly validated and all nine tools are annotated read-only. No arbitrary URLs, commands, write operations, device control or cache mutation. Compatibility with individual AI applications depends on their supported MCP transport and protocol versions.

## Tariff flags

Query the current month's flag or the available monthly history. Values represent tariff-flag surcharges in **R$/kWh**, not the total electricity rate.

```bash
curl 'https://tarifas-energia-api.onrender.com/distribuidoras/bandeira/atual'
curl 'https://tarifas-energia-api.onrender.com/distribuidoras/bandeira/historico'
```

| Field in `dados` | Meaning |
|---|---|
| `mes` | Monthly period in YYYY-MM format |
| `tipo` | `verde`, `amarela`, `vermelha` or `escassez_hidrica` |
| `valor_adicional_kwh` | Tariff-flag surcharge in R$/kWh |
| `patamar` | 1 or 2, only when the flag is red |

The current endpoint returns an object; history returns a list sorted by month. If the current flag is unavailable, the current endpoint returns HTTP 503 rather than assuming green. See the [methodology](#tariff-methodology-and-official-sources) for sources and fallback rules.

## Example Request

### Energy Cost Estimation

`POST /distribuidoras/projecao`

Request body:

```json
{
  "consumo_kwh": 100,
  "distribuidora_slug": "neoenergia-brasilia"
}
```

The API processes the supplied consumption and distributor information to estimate electricity costs.

## Getting Started

### Prerequisites

- Node.js
- npm
- Git

### Installation

```bash
git clone https://github.com/mpfarias/tarifas-energia-api.git
cd tarifas-energia-api
npm ci
```

Install dependencies from the committed lockfile; `node_modules` is not versioned.

### Start the application

```bash
npm start
```

Default local address:

```text
http://localhost:3000
```

### Development mode

```bash
npm run dev
```

#### HTTP responses and errors

All REST error responses generated by the application are JSON, using the existing envelope `{"sucesso":false,"erro":"..."}`. Domain-specific fields (including identity conflicts) and successful response contracts remain unchanged. Unknown routes return 404; unsupported methods on known routes return 405 with `Allow`; OPTIONS returns 204 with `Allow` and route-specific REST CORS methods; GET also supports HEAD without a body. Malformed JSON returns 400, request bodies over the existing 100 KiB JSON limit return 413, unsupported encoding/charset returns 415, and unexpected internal errors return generic 500 without exposing exception details. Existing cache-unavailable 503 responses retain their retry guidance. The retired administrative route remains 410 and MCP retains its separate JSON-RPC envelope. Infrastructure/proxy errors are outside the application contract.

#### Public API protection

REST data requests share a per-instance token bucket: 120 initial/burst requests, continuously replenished at 20 requests/second, and up to 32 concurrent requests (including body parsing). MCP has a separate 40-request burst, 10 requests/second and eight concurrent requests, retaining its JSON-RPC envelope. When capacity is exhausted, HTTP 429 includes `Retry-After: 1`; back off with jitter and retry. These are shared capacity safeguards, not per-IP quotas or a DDoS guarantee; forwarding headers are not trusted and no per-client state is stored. REST URLs above 8 KiB return 414. Root/status GET/HEAD, documentation and OPTIONS are exempt from the REST data budget. The six Swagger/OpenAPI routes have a separate per-instance limit of 120 GET/HEAD requests per 10-second fixed window, with one shared key (no IP or user tracking). HTTP 429 returns JSON with Retry-After and no-store; data operations and health checks retain their independent budgets. No API key is required.

Public REST responses allow cross-origin browser access (`Access-Control-Allow-Origin: *`, no credentials); known-route OPTIONS advertises allowed methods and Content-Type. Allow, Retry-After and tariff source/date headers are exposed. MCP is not enabled for cross-origin browser use; its existing Origin restrictions remain. Swagger retains its restrictive CSP and application responses suppress X-Powered-By and set nosniff, anti-framing and referrer protections.

#### Security review and reporting

The HTTP server limits header receipt to 10 seconds and request receipt to 30 seconds (transport-level 408 may not be JSON). All REST POST responses use no-store. Official ANEEL datastore reads have bounded page/aggregate size and a total deadline; invalid or incomplete data cannot replace the last valid cache. Capacity rejections are counted per minute by protocol without recording IPs or payloads. See [the scoped OWASP review](docs/security-review.md) and [responsible disclosure policy](SECURITY.md). Dependency audit and CodeQL analysis run in CI; do not infer full security certification from passing tests.

## Initialize the data cache

Residential cache state is private to its service instance: one immutable capture contains both tariff rows and source/date. Every cache-dependent residential HTTP response uses a single capture for its body and provenance headers, and distributor identity lookup reads the same provider. Expired or future-dated captures and expired rows are excluded without mutation; failed refreshes preserve the last valid capture, and overlapping refreshes share a single download. The existing HTTP/MCP contracts, refresh schedule, and seven-day freshness limits are unchanged.

The application initializes its cache and refreshes official data in the background: residential tariffs and flags hourly, advanced/historical tariffs daily, with retry after failures. Concurrent refreshes of the same dataset share a single download. The existing freshness and validity limits still apply.

**Breaking change limited to the former maintenance route:** `/carregar-cache` is permanently retired. It responds with HTTP 410 and JSON (HEAD has no body) for every supported HTTP method, without triggering a download or changing the cache. No public replacement exists. The 28 documented REST operations and nine MCP tools are unaffected. Integrators should remove manual refresh calls and use `/distribuidoras/status` for liveness; tariff queries return 503 when required data is unavailable. `app.js` composes HTTP routes without starting refresh jobs; `index.js` owns startup and background scheduling.

## Tariff methodology and official sources

- Legacy distributor endpoints: residential B1 conventional application tariffs only (ordinary residential subclass, excludes social tariffs and distributed-generation compensation).
- Both TE and TUSD are converted from R$/MWh to R$/kWh. Active validity dates are checked using the Brasília time zone.
- `POST /distribuidoras/projecao` estimates the supplied consumption multiplied by TE + TUSD + monthly flag. It is **not a final bill**: taxes, public lighting, and connection-specific minimum availability charges are excluded.
- `GET /distribuidoras/bandeira/historico` exposes monthly flags (initial snapshot Jan 2015–Dec 2026; refreshed from the official data source).
- Official data: https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica and https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42.
- ANEEL's tariff dataset does not include a state field. The API joins CNPJ with an official INDGER commercial-data snapshot of active consumer units by IBGE municipality (see `data/distribuidoras-uf.json`). `estados` lists observed states; `estado` is the sole state when unambiguous, otherwise null. `referencia_estados` is the reporting month. State filtering accepts multi-state coverage. This is observed service coverage, not the legal concession perimeter; unknown CNPJs remain unclassified. The snapshot must be refreshed separately when ANEEL publishes new geographic data.

### Resilience to ANEEL outages

The service initializes from a verified ANEEL residential B1 application-tariff capture (2026-12-31) if available, then immediately fetches official data. Failed refreshes retry after one minute, while routine refreshes remain hourly. A tariff cache is usable for at most seven calendar days from retrieval and never beyond each tariff's validity. Tariff responses include `X-Tariff-Source` and `X-Tariff-Data-Date`; unavailable data returns HTTP 503 with `Retry-After` rather than a misleading 404. The committed snapshot should be refreshed from the official dataset at least weekly; it is not a replacement for live data.

### Officially announced flags pending datastore ingestion

The ANEEL announcement of [23 December 2026](https://www.gov.br/aneel/pt-br/assuntos/noticias/2026/ano-novo-comeca-com-bandeira-tarifaria-verde-em-janeiro) confirms green for January 2027 (R$0/kWh). The separate exact-month fallback covers that month if absent from the datastore. The datastore takes precedence, and the announcement enters the historical endpoint only from its effective month. December remains the current flag until January begins in Brasília time; unknown months are not inferred.

## Tests

### Quality gate for maintainers

With Node.js 22 and `npm ci --ignore-scripts`, run `npm run verify` before each development stage and PR. It fails on syntax errors, regression/integration tests, REST/MCP/OpenAPI/README inconsistencies, insufficient coverage or known dependency vulnerabilities (low severity or higher). Tests cover offline refresh failure/recovery and 32 bounded local requests in waves of eight; the reported p95 is a local smoke metric, not a production SLA. Coverage floors: 95% lines, 93% branches and 90% functions, with an LCOV report at `coverage/lcov.info` and TAP results at `coverage/test-results.tap` (skipped or TODO tests fail the gate). All application modules in the runtime layers must appear in the report; the server startup entry point and browser Swagger script have separate syntax/behavior checks, not coverage claims. Review uncovered code and official source freshness separately.

The GitHub Actions regression workflow runs the same quality gate; CodeQL remains a separate security workflow. After confirming matching main and live Render commit SHAs, run `npm run verify:production` for non-destructive public checks. The local gate does not itself verify CI, Render or live ANEEL sources. See [AGENTS.md](AGENTS.md) for the required review, deployment and evidence checklist; stop rather than proceed with failed or unverified mandatory checks.


After deploying a validated commit, run `node scripts/smokePublicApi.js` from the repository to check the public REST examples and schemas, Swagger assets, validation and all nine read-only MCP tools. This script never refreshes production cache. It assumes the historical reference examples have not been revised.

Run `npm ci` and `npm test` for scheduling, tariff validity, TE/TUSD, historical flags and local HTTP integration tests, including the advanced tariff filters, unit separation, pagination, CSV validation and cache availability (no upstream access required).

## Deployment

Deployment URL:

https://tarifas-energia-api.onrender.com

Availability may vary depending on hosting and external data services.

## Potential Applications

- Energy consumption monitoring
- Electricity cost estimation tools
- Smart home integrations
- IoT energy monitoring solutions
- Residential energy dashboards
- Public data integration projects

## Data Source

Brazilian National Electric Energy Agency — ANEEL.

https://www.gov.br/aneel/

Tariff information and estimated costs may differ from actual electricity bills. Results should be treated as estimates.

## Engineering Skills Demonstrated

- Backend development
- REST API design
- External data integration
- CSV data processing
- Data caching
- API endpoint design
- JavaScript and Node.js development

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

## Author

**Marcelo Farias**

Software developer focused on applied AI, automation, systems integration, and software engineering.

- [LinkedIn](https://www.linkedin.com/in/mpfarias/)
- [GitHub](https://github.com/mpfarias)
- [Professional Website](https://www.marcelofarias.dev.br)
