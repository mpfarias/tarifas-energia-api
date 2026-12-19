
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

## Tests

Run `npm test` for the cache scheduling regression tests (no upstream access required).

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
