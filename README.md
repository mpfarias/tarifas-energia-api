
# Brazilian Electricity Tariffs API

A REST API for accessing Brazilian electricity tariff data, querying electricity distributors, and estimating energy consumption costs.

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-000000?logo=express&logoColor=white)
![REST API](https://img.shields.io/badge/Architecture-REST%20API-blue)
![Version](https://img.shields.io/badge/Version-1.0.0-green)

## Overview

The Brazilian Electricity Tariffs API provides structured access to electricity tariff information based on data from ANEEL, the Brazilian National Electric Energy Agency.

The project was developed to simplify electricity tariff data integration and support applications related to energy monitoring, consumption analysis, and cost estimation.

## Features

- Electricity distributor search by name
- Distributor filtering by Brazilian state
- Cached electricity tariff information
- Current tariff flag information
- Distributor lookup using unique identifiers
- Energy consumption cost estimation
- CSV data processing
- JSON-based REST API responses

## Technology Stack

| Technology | Purpose |
|---|---|
| JavaScript | Application development |
| Node.js | Server-side runtime |
| Express.js | REST API framework |
| Axios | HTTP requests and external data integration |
| CSV Parser | CSV data processing |
| Nodemon | Development environment |

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/distribuidoras/status` | Check API status |
| GET | `/distribuidoras/bandeira/atual` | Retrieve current tariff flag |
| GET | `/distribuidoras/cache` | Retrieve cached distributors |
| GET | `/distribuidoras/slugs` | List distributor identifiers |
| GET | `/distribuidoras/selecionaveis` | List selectable distributors |
| GET | `/distribuidoras/buscar?nome=NAME` | Search distributors by name |
| GET | `/distribuidoras/estado/:uf` | Filter distributors by state |
| GET | `/distribuidoras/:slug` | Retrieve a specific distributor |
| POST | `/distribuidoras/projecao` | Estimate energy consumption costs |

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
npm install
```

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

### Initialize the data cache

The application loads the cache at startup and refreshes it every hour. Concurrent refresh requests share one download; an upstream failure retains the previous successful cache until the next retry. The existing manual initialization endpoint remains available for local development:

```text
GET /carregar-cache
```

## Tariff methodology and official sources

- Residential B1 conventional application tariffs only (ordinary residential subclass, excludes social tariffs and distributed-generation compensation).
- Both TE and TUSD are converted from R$/MWh to R$/kWh. Active validity dates are checked using the Brasília time zone.
- `POST /distribuidoras/projecao` estimates the supplied consumption multiplied by TE + TUSD + monthly flag. It is **not a final bill**: taxes, public lighting, and connection-specific minimum availability charges are excluded.
- `GET /distribuidoras/bandeira/historico` exposes monthly flags (initial snapshot Jan 2015–Dec 2026; refreshed from the official data source).
- Official data: https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica and https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42.
- ANEEL's tariff dataset does not include a state field. The API joins CNPJ with an official INDGER commercial-data snapshot of active consumer units by IBGE municipality (see `data/distribuidoras-uf.json`). `estados` lists observed states; `estado` is the sole state when unambiguous, otherwise null. `referencia_estados` is the reporting month. State filtering accepts multi-state coverage. This is observed service coverage, not the legal concession perimeter; unknown CNPJs remain unclassified. The snapshot must be refreshed separately when ANEEL publishes new geographic data.

## Tests

Run `npm ci` and `npm test` for scheduling, tariff validity, TE/TUSD, historical flags and local HTTP integration tests (no upstream access required).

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


### Resilience to ANEEL outages

The service initializes from a verified ANEEL residential B1 application-tariff capture (2026-12-25) if available, then immediately fetches official data. Failed refreshes retry after one minute, while routine refreshes remain hourly. A tariff cache is usable for at most seven calendar days from retrieval and never beyond each tariff's validity. Tariff responses include `X-Tariff-Source` and `X-Tariff-Data-Date`; unavailable data returns HTTP 503 with `Retry-After` rather than a misleading 404. The committed snapshot should be refreshed from the official dataset at least weekly; it is not a replacement for live data.

### Officially announced flags pending datastore ingestion

The ANEEL announcement of [23 December 2026](https://www.gov.br/aneel/pt-br/assuntos/noticias/2026/ano-novo-comeca-com-bandeira-tarifaria-verde-em-janeiro) confirms green for January 2027 (R$0/kWh). The separate exact-month fallback covers that month if absent from the datastore. The datastore takes precedence, and the announcement enters the historical endpoint only from its effective month. December remains the current flag until January begins in Brasília time; unknown months are not inferred.
