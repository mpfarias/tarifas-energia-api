# API Brasileira de Tarifas de Energia Elétrica

<p align="center"><strong>Dados oficiais da ANEEL para aplicações de energia, IoT e inteligência artificial.</strong></p>
<p align="center">Consulte tarifas e distribuidoras, analise a vigência e estime custos de consumo.</p>
<p align="center"><a href="README.md">English</a> · <strong>Português (Brasil)</strong></p>

<p align="center">
  <a href="https://github.com/mpfarias/tarifas-energia-api/releases/latest"><img alt="Versão estável" src="https://img.shields.io/github/v/release/mpfarias/tarifas-energia-api?color=0e7490"></a>
  <a href="https://github.com/mpfarias/tarifas-energia-api/actions/workflows/cache-tests.yml"><img alt="Testes automatizados" src="https://github.com/mpfarias/tarifas-energia-api/actions/workflows/cache-tests.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="Licença MIT" src="https://img.shields.io/github/license/mpfarias/tarifas-energia-api?color=0e7490"></a>
  <img alt="Node.js 22" src="https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white">
  <img alt="REST API" src="https://img.shields.io/badge/API-REST-2563eb">
  <img alt="MCP Streamable HTTP" src="https://img.shields.io/badge/MCP-Streamable%20HTTP-7c3aed">
  <a href="https://tarifas-energia-api.onrender.com/distribuidoras/status"><img alt="Consultar status da API" src="https://img.shields.io/badge/API-verificar%20status-0e7490"></a>
</p>
<p align="center">
  <a href="https://github.com/mpfarias/tarifas-energia-api/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/mpfarias/tarifas-energia-api?style=flat"></a>
  <a href="https://github.com/mpfarias/tarifas-energia-api/forks"><img alt="GitHub forks" src="https://img.shields.io/github/forks/mpfarias/tarifas-energia-api?style=flat"></a>
  <a href="https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica"><img alt="Dados oficiais ANEEL" src="https://img.shields.io/badge/Data-ANEEL-0f766e"></a>
</p>

**API pública:** [`https://tarifas-energia-api.onrender.com`](https://tarifas-energia-api.onrender.com) · **MCP:** `https://tarifas-energia-api.onrender.com/mcp`

<p align="center">
  <a href="https://tarifas-energia-api.onrender.com/docs"><strong>Testar no Swagger</strong></a> ·
  <a href="https://tarifas-energia-api.onrender.com/distribuidoras/status">Status da API</a> ·
  <a href="https://github.com/mpfarias/tarifas-energia-api/releases/tag/v1.1.0">Versão 1.1.0</a>
</p>

[Começar](#experimente-agora) · [Funcionalidades](#explore-as-funcionalidades) · [Endpoints](#endpoints-da-api) · [Integração com IA](#integração-com-ia-via-model-context-protocol-mcp) · [Instalação](#como-começar) · [Metodologia](#metodologia-tarifária-e-fontes-oficiais) · [Testes](#testes) · [Licença](#licença)

## Arquitetura interna

As rotas de negócio registram os manipuladores HTTP em `controllers/`; regras tarifárias e cálculos reutilizáveis ficam em `domain/`, independentes do Express, de requisições externas e de caches mutáveis. `services/` cuida da coleta oficial e do cache, `mcp/` registra as ferramentas MCP e `middleware/` aplica a política HTTP. Consulte a [arquitetura e regras de dependência](docs/architecture.md#português). Os contratos públicos REST e MCP permanecem inalterados.

REST e MCP compartilham `services/tariffOperations.js` nas nove operações de leitura em comum: validação, seleção de snapshots, consulta de bandeiras, execução do domínio e metadados de origem. Permanecem inalterados a paginação de cada transporte, os status/cabeçalhos HTTP, os limites dos esquemas MCP e os formatos de resposta. Testes de paridade exercitam os dois transportes com os mesmos dados de teste.

## Versão 1.1.0

Esta versão acrescenta três operações REST de leitura, preservando os contratos existentes da API:

| Funcionalidade | Entrada de exemplo | Resultado histórico | Testar |
|---|---|---:|---|
| [Medições reais de energia](#análise-de-medições-reais-de-energia) | 4 intervalos medidos (9.000 Wh) | **9 kWh · R$ 7,40** | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Perfil de múltiplos equipamentos](#perfil-de-consumo-por-múltiplos-equipamentos) | Dois aparelhos de 900 W e chuveiro de 5.500 W | **298,5 kWh · R$ 245,41** | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Consumo de equipamento](#calculadora-de-consumo-por-equipamento) | 1.200 W × 8 h/dia × 30 dias | **288 kWh · R$ 214,09** | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/equipamento?cnpj=07522669000192&data=2025-01-01&potencia_w=1200&horas_por_dia=8&dias=30) |
| [Projeção mensal](#projeção-de-consumo-mensal) | 100 kWh em 10 dias de um ciclo de 31 | **310 kWh · R$ 230,44** | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/projecao?cnpj=07522669000192&data=2025-01-01&inicio_ciclo=2025-01-01&fim_ciclo=2025-01-31&fim_observacao=2025-01-10&consumo_kwh=100) |
| [Estimativa residencial](#estimativa-tarifária-residencial-detalhada) | 300 kWh; TE, TUSD e bandeira aplicável | **R$ 246,64** | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/residencial?cnpj=07522669000192&data=2025-08-01&consumo_kwh=300&bandeira_aplicavel=true) |

Exemplos históricos de Neoenergia Brasília (01/01/2025 para equipamento e projeção; 01/08/2025 para estimativa detalhada, economia, perfil e medições, com bandeira vermelha patamar 2 e aplicabilidade confirmada). Os links consultam a API pública. Os valores podem mudar se a fonte histórica for revisada.

As 28 operações REST documentadas e as nove ferramentas MCP continuam cobertas pelos testes de regressão. As estimativas não representam a fatura final; não incluem impostos ou outros encargos. Consulte o [histórico de versões](https://github.com/mpfarias/tarifas-energia-api/releases).

## Documentação interativa Swagger / OpenAPI

[**Abrir Swagger UI — testar endpoints**](https://tarifas-energia-api.onrender.com/docs) · [Especificação OpenAPI 3.0.3 (JSON)](https://tarifas-energia-api.onrender.com/openapi.json)

A documentação reúne 28 operações REST. Abra uma operação, clique em `Try it out`, preencha os parâmetros (ou o corpo JSON) e clique em `Execute`. A interface mostra o comando cURL, o código HTTP, os cabeçalhos e a resposta real. Os exemplos fixos, capturados em 28/12/2026, são ilustrativos; os dados retornados ao executar dependem da fonte e da vigência. As listas extensas dos exemplos foram abreviadas.

A interface é hospedada na própria API, sem CDN ou validador externo, e permite apenas as consultas GET documentadas e os POSTs de estimativas, simulações, perfil, medições e consulta em lote, que não gravam estado. A rota descontinuada `/carregar-cache` não integra o Swagger; MCP continua documentado na seção [Integração com IA](#integração-com-ia-via-model-context-protocol-mcp). Para usar localmente, execute `npm ci` e `npm start` e abra `http://localhost:3000/docs`.

## Experimente agora

Não é necessário cadastro ou chave de API para consultar os endpoints públicos. Comece por uma consulta de leitura:

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/filtro?uf=DF&subgrupo=B1&limite=3'
```

[Consultar status da API](https://tarifas-energia-api.onrender.com/distribuidoras/status) · [Bandeira vigente](https://tarifas-energia-api.onrender.com/distribuidoras/bandeira/atual) · [Histórico de bandeiras](https://tarifas-energia-api.onrender.com/distribuidoras/bandeira/historico)

> [!IMPORTANT]
> TE e TUSD são componentes tarifários homologados, não o valor final da fatura. Consulte as unidades, a vigência e os metadados da fonte. Dados indisponíveis ou ambíguos não devem ser tratados como zero.

## Explore as funcionalidades

| O que você quer fazer? | Guia e exemplos | Testar |
|---|---|---|
| [Medições reais de energia](#análise-de-medições-reais-de-energia) | Consumo e custo por dispositivo e intervalo | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Analisar múltiplos equipamentos](#perfil-de-consumo-por-múltiplos-equipamentos) | Consumo, custo e ranking por grupo | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Simular economia e retorno](#economia-energética-e-retorno-do-investimento) | Comparar dois cenários e investimento incremental | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Calcular consumo de equipamento](#calculadora-de-consumo-por-equipamento) | Potência, horas, dias e TE/TUSD B1 | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/equipamento?cnpj=07522669000192&data=2025-01-01&potencia_w=1200&horas_por_dia=8&dias=30) |
| [Projetar consumo mensal](#projeção-de-consumo-mensal) | Consumo observado, dias restantes e custo estimado | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/projecao?cnpj=07522669000192&data=2025-01-01&inicio_ciclo=2025-01-01&fim_ciclo=2025-01-31&fim_observacao=2025-01-10&consumo_kwh=100) |
| [Estimar tarifa residencial detalhada](#estimativa-tarifária-residencial-detalhada) | TE, TUSD e bandeira por competência | [JSON](https://tarifas-energia-api.onrender.com/tarifas/consumo/residencial?cnpj=07522669000192&data=2025-08-01&consumo_kwh=300&bandeira_aplicavel=true) |
| [Identificar distribuidoras](#identificação-de-distribuidoras) | CNPJ, nome oficial e slug legado | [JSON](https://tarifas-energia-api.onrender.com/identificadores/distribuidoras?identificador=07522669000192) |
| [Localizar por município](#consulta-de-distribuidoras-por-município) | Código IBGE e cobertura observada | [JSON](https://tarifas-energia-api.onrender.com/municipios/5300108/distribuidoras) |
| [Consultar tarifas vigentes](#busca-avançada-de-tarifas) | TE/TUSD, classe, UF e unidade | [JSON](https://tarifas-energia-api.onrender.com/tarifas/filtro?uf=DF&distribuidora=Neoenergia+Bras%C3%ADlia&classe=Residencial&subclasse=Baixa+Renda&subgrupo=B1&modalidade=Convencional+pr%C3%A9-pagamento&posto=N%C3%A3o+se+aplica&unidade=R%24%2FkWh&pagina=1&limite=1) |
| [Consultar tarifas históricas](#consulta-histórica-de-tarifas-tetusd) | Data de vigência e resolução | [JSON](https://tarifas-energia-api.onrender.com/tarifas/historico?cnpj=07522669000192&data=2025-01-01&classe=Residencial&subclasse=Residencial&subgrupo=B1&modalidade=Convencional&posto=N%C3%A3o+se+aplica&unidade=R%24%2FkWh&pagina=1&limite=1) |
| [Analisar evolução](#evolução-histórica-de-tarifas-por-período) | Intervalos, lacunas e sobreposições | [JSON](https://tarifas-energia-api.onrender.com/tarifas/evolucao?cnpj=07522669000192&data_inicio=2024-10-22&data_fim=2025-10-21&classe=Residencial&subclasse=Residencial&subgrupo=B1&modalidade=Convencional&posto=N%C3%A3o+se+aplica&unidade=R%24%2FkWh&pagina=1&limite=1) |
| [Comparar distribuidoras](#comparação-tarifária-entre-distribuidoras) | Mesma data, categoria e unidade | [JSON](https://tarifas-energia-api.onrender.com/tarifas/comparacao?cnpjs=07522669000192%2C02341470000144&data=2025-01-01&classe=Residencial&subclasse=Residencial&subgrupo=B1&modalidade=Convencional&posto=N%C3%A3o+se+aplica&unidade=R%24%2FkWh) |
| [Simular tarifa branca](#simulação-de-tarifa-branca) | Consumo por posto tarifário | [JSON](https://tarifas-energia-api.onrender.com/tarifas/simulacao/branca?cnpj=07522669000192&data=2025-01-01&classe=Residencial&subclasse=Residencial&subgrupo=B1&ponta_kwh=30&intermediario_kwh=30&fora_ponta_kwh=240) |
| [Integrar dispositivos IoT](#integração-iot-e-consulta-tarifária-em-lote) | Até 20 consultas exatas por lote | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Integrar agentes de IA](#integração-com-ia-via-model-context-protocol-mcp) | Nove ferramentas MCP somente leitura | [SDK / MCP](#conexão-pelo-sdk-oficial-nodejs) |
| [Estimar custos](#estimativa-de-custo-de-energia) | Projeção residencial com bandeira vigente | [Swagger](https://tarifas-energia-api.onrender.com/docs) |
| [Consultar bandeiras](#bandeiras-tarifárias) | Histórico mensal e bandeira atual | [JSON](https://tarifas-energia-api.onrender.com/distribuidoras/bandeira/atual) |

Clique nos guias para ver parâmetros, exemplos e limitações. As respostas JSON mais extensas podem ser expandidas com um clique.

---

## Visão geral

A API Brasileira de Tarifas de Energia Elétrica oferece acesso estruturado às informações tarifárias a partir dos dados da Agência Nacional de Energia Elétrica (ANEEL).

O projeto foi desenvolvido para facilitar a integração desses dados e apoiar aplicações de monitoramento energético, análise de consumo e estimativa de custos.

## Funcionalidades

<details>
<summary><strong>Expandir lista completa de funcionalidades</strong></summary>

- Análise de consumo medido em Wh (IoT), com custo e referência tarifária por data, intervalo e dispositivo.
- Perfil de consumo de múltiplos equipamentos com custos individuais e agregados, projeção anual e ranking.
- Simulador de economia energética e retorno simples para troca de equipamentos ou mudança de hábitos, com bandeira oficial opcional.
- Calculadora de consumo e custo tarifário de equipamentos a partir de potência e uso informados.
- Projeção de consumo do ciclo de faturamento com média diária observada e custo TE/TUSD de referência.
- Estimativa residencial histórica discriminada: TE, TUSD e bandeira oficial, com confirmação de aplicabilidade.
- Integração MCP somente leitura para agentes de IA e clientes compatíveis.
- Busca de distribuidoras de energia elétrica pelo nome.
- Filtro de distribuidoras por unidade federativa.
- Consulta tarifária em lote e integração por gateway IoT.
- Simulação de tarifa branca em comparação com a convencional.
- Comparação de TE/TUSD homologadas entre distribuidoras na mesma data e categoria.
- Evolução histórica de tarifas por período com indicação de lacunas e sobreposições.
- Consulta histórica de TE/TUSD por CNPJ da distribuidora e data de vigência.
- Busca avançada de tarifas vigentes por classe, subclasse, subgrupo, modalidade, distribuidora, UF, posto tarifário e unidade.
- Consulta de distribuidoras observadas pelo código IBGE do município.
- Informações tarifárias armazenadas em cache.
- Consulta da bandeira tarifária atual.
- Identificação de distribuidoras por CNPJ, nomes oficiais observados e slugs legados.
- Estimativa de custos de consumo de energia.
- Processamento de dados CSV.
- Respostas da API REST em JSON.

</details>

## Tecnologias utilizadas

<details>
<summary><strong>Expandir stack tecnológica</strong></summary>

| Tecnologia | Finalidade |
|---|---|
| JavaScript | Desenvolvimento da aplicação |
| Node.js | Ambiente de execução do servidor |
| Express.js | Framework de API REST |
| Axios | Requisições HTTP e integração com dados externos |
| CSV Parser | Processamento de arquivos CSV |
| SDK Model Context Protocol / Zod | Streamable HTTP e validação estrita das ferramentas |
| Nodemon | Ambiente de desenvolvimento |

</details>

## Endpoints da API

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/` | Resposta inicial da API |
| GET | `/docs` | Documentação interativa Swagger UI |
| GET | `/openapi.json` | Especificação OpenAPI em JSON |
| POST | `/mcp` | MCP Streamable HTTP somente leitura: nove ferramentas tarifárias |
| GET | `/identificadores/distribuidoras?identificador=VALUE` | Identifica distribuidoras por CNPJ, nomes oficiais e slugs legados |
| GET | `/municipios/:codigoIbge/distribuidoras` | Consulta distribuidoras observadas pelo código IBGE de sete dígitos |
| POST | `/tarifas/lote` | Lote de leitura com 1–20 consultas tarifárias exatas para dispositivos e aplicações |
| GET | `/tarifas/consumo/equipamento` | Estima kWh e custo TE/TUSD B1 de um equipamento |
| GET | `/tarifas/consumo/projecao` | Projeta kWh e custo TE/TUSD B1 do ciclo |
| GET | `/tarifas/consumo/residencial` | Estima TE, TUSD, bandeira e total em data de referência |
| POST | `/tarifas/consumo/equipamentos` | Ranking e agregação de 1–50 grupos de equipamentos na mesma tarifa B1 |
| POST | `/tarifas/consumo/medicoes` | Custo de medições reais por dispositivo e data local |
| POST | `/tarifas/simulacao/economia` | Compara economia mensal/anual na tarifa oficial de referência |
| POST | `/tarifas/simulacao/retorno` | Inclui investimento incremental e retorno simples |
| GET | `/tarifas/simulacao/branca` | Simula TE/TUSD branca versus convencional com kWh explícito por posto |
| GET | `/tarifas/comparacao` | Compara TE/TUSD oficiais de 2–10 distribuidoras na mesma data e categoria |
| GET | `/tarifas/evolucao` | Evolução tarifária cronológica em intervalo de datas inclusivo |
| GET | `/tarifas/historico?cnpj=CNPJ&data=YYYY-MM-DD` | Consulta histórico de TE/TUSD homologadas por data |
| GET | `/tarifas/filtro` | Pesquisa tarifas oficiais de aplicação vigentes com paginação |
| GET | `/distribuidoras/atualizar/csv-url` | URL CSV oficial configurada (somente metadados) |
| GET | `/distribuidoras/status` | Consulta status da API |
| GET | `/distribuidoras/bandeira/atual` | Consulta bandeira tarifária atual |
| GET | `/distribuidoras/bandeira/historico` | Consulta histórico mensal de bandeiras efetivas |
| GET | `/distribuidoras/cache` | Consulta distribuidoras armazenadas em cache |
| GET | `/distribuidoras` | Lista tarifas residenciais vigentes em cache |
| GET | `/distribuidoras/slugs` | Lista identificadores de distribuidoras |
| GET | `/distribuidoras/selecionaveis` | Lista distribuidoras selecionáveis |
| GET | `/distribuidoras/buscar?nome=NAME` | Busca distribuidoras por nome |
| GET | `/distribuidoras/estado/:uf` | Filtra distribuidoras por UF |
| GET | `/distribuidoras/:slug` | Consulta uma distribuidora específica |
| POST | `/distribuidoras/projecao` | Estima custos de consumo de energia |

**Metadados da fonte:** `GET /distribuidoras/atualizar/csv-url` retorna a URL oficial da ANEEL configurada para as importações tarifárias. Não consulta a ANEEL, não verifica a disponibilidade da fonte e não atualiza o cache. Não é necessário para consumir os dados da API.

## Identificação de distribuidoras

`GET /identificadores/distribuidoras?identificador=VALUE` identifica uma única distribuidora pelo CNPJ exato (14 dígitos, inclusive zeros à esquerda, ou com a máscara padrão), sigla/nome ou razão social oficial, ou slug legado. O parâmetro de consulta é obrigatório, aceita uma única string de até 256 caracteres e não pode ser repetido. A comparação textual ignora maiúsculas, minúsculas, acentos e sequências de pontuação/espaçamento; a correspondência é exata após a normalização, não por prefixo, substring ou aproximação. Uma entrada exclusivamente numérica deve ser um CNPJ. O CNPJ é um identificador observado nas fontes, não uma validação cadastral independente.

Exemplos (codifique nomes e pontuação para uso na URL):

```bash
curl 'https://tarifas-energia-api.onrender.com/identificadores/distribuidoras?identificador=02341470000144'
curl 'https://tarifas-energia-api.onrender.com/identificadores/distribuidoras?identificador=Roraima%20Energia'
curl 'https://tarifas-energia-api.onrender.com/identificadores/distribuidoras?identificador=ambar-roraima'
```

Exemplo de resposta das capturas de 28 de dezembro de 2026 (metadados das fontes e aliases podem mudar):

<details>
<summary><strong>Ver JSON — identificação de distribuidoras</strong></summary>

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

- **200:** um CNPJ correspondente; `dados` inclui nomes tarifários vigentes, razão social do INDGER (pode ser nula), aliases e respectivas fontes, além dos slugs residenciais legados utilizáveis e inequívocos. `tarifa_vigente_disponivel` indica a existência de tarifa de aplicação comum vigente na cobertura compatível com a base avançada, não a disponibilidade de todas as categorias.
- **400:** identificador inválido, ausente ou repetido, ou parâmetro de consulta não suportado.
- **404:** nenhuma correspondência nas fontes consultadas (isso não significa que a entidade não exista).
- **409:** alias ambíguo; `candidatos` contém todos os CNPJs correspondentes e suas evidências, ordenados por CNPJ. Repita a consulta com um CNPJ candidato. Não há seleção automática.
- **503:** captura tarifária avançada ausente, desatualizada (mais de sete dias) ou sem registros vigentes. Tente novamente após 60 segundos.
- **Fontes:** [tarifas de aplicação da ANEEL](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica) (somente registros vigentes, do cache tarifário avançado); [dados comerciais do INDGER da ANEEL](https://dadosabertos.aneel.gov.br/dataset/indger-indicadores-gerenciais-da-distribuicao) (competência da captura municipal, incluindo siglas e razões sociais observadas); e cache residencial existente, quando atualizado. Todos os cruzamentos utilizam o CNPJ exato. A resposta informa separadamente as datas das fontes, e os cabeçalhos tarifários descrevem o cache avançado.
- **Limitações:** não há aliases inventados nem fusões presumidas; nomes anteriores são apenas aqueles observados na captura disponível do INDGER, não um cadastro histórico completo. Marcadores genéricos como “Não Informado” não são aliases. Uma distribuidora observada no INDGER pode não ter tarifa vigente compatível. `slugs_legados` vazio significa que não há slug residencial atual, inequívoco e verificado em cache atualizado; utilize o CNPJ neste endpoint, não nas rotas legadas de slug. Os endpoints legados e a geração de slugs permanecem inalterados. A atribuição dos dados de origem sujeitos à ODbL é preservada na resposta.

## Consulta de distribuidoras por município

`GET /municipios/:codigoIbge/distribuidoras` retorna distribuidoras com quantidade positiva de unidades consumidoras ativas informadas para o município solicitado nos dados comerciais do INDGER da ANEEL. O parâmetro de rota deve conter o código IBGE do município com sete dígitos; não são necessários parâmetros de consulta. O nome e a UF do município vêm diretamente do IBGE; os nomes, CNPJs e quantidades das distribuidoras vêm da ANEEL. Não há busca aproximada de nomes ou inferência de cobertura.

```bash
curl 'https://tarifas-energia-api.onrender.com/municipios/5300108/distribuidoras'
```

Exemplo de resposta da captura inicial publicada:

<details>
<summary><strong>Ver JSON — consulta municipal</strong></summary>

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

- **HTTP 200:** código municipal válido, com `unica_observada`, `multiplas_observadas` ou `sem_registros` (lista vazia de distribuidoras). Múltiplas distribuidoras são retornadas em ordem crescente de CNPJ, nunca selecionadas automaticamente por porte ou nome. Por exemplo, `4219002` (Urussanga, SC) tem múltiplas prestadoras observadas.
- **HTTP 400:** código malformado; **HTTP 404:** código de sete dígitos ausente da referência IBGE. A consulta é independente do cache tarifário em tempo real e não dispara requisições externas.
- **Cobertura:** unidades consumidoras ativas observadas, não perímetro legal de concessão ou confirmação de atendimento a um imóvel específico. Uma única distribuidora observada não garante exclusividade; lista vazia não significa ausência de fornecimento de energia. Este endpoint não retorna tarifas nem determina a distribuidora de um consumidor individual. Utilize o CNPJ para comparar registros tarifários na pesquisa separada.
- **Fonte e atualização:** a captura versionada no repositório é construída a partir de uma única competência, sem misturar períodos. Captura inicial: 5.571 municípios IBGE, 5.557 com observações, 6.192 observações incluídas em 98 distribuidoras e 522 municípios com múltiplas observações. Dos 6.199 registros de origem de outubro de 2026, seis informavam zero unidades ativas e um não tinha código IBGE correspondente (1403205). Novembro tinha inicialmente apenas 76 registros e não foi promovido. As datas das fontes acompanham cada resposta.
- **Licenciamento dos dados:** os dados INDGER da ANEEL estão disponíveis sob a [Open Data Commons Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/); a atribuição à ANEEL e ao IBGE é preservada na base e nas respostas. A licença MIT do repositório cobre o código da aplicação, não substitui os termos dos dados de origem.

### Atualização da captura municipal

A consulta utiliza uma captura local versionada, não atualização geográfica automática em tempo real. Durante a manutenção mensal, confirme que a competência está substancialmente preenchida antes de atualizar. Execute:

```bash
node scripts/updateMunicipalitySnapshot.js 2026-10
npm test
```

Substitua a data pela competência verificada. O script baixa dados oficiais do IBGE e do INDGER, verifica paginação completa, cruzamentos exatos, quantidades numéricas e duplicidades, e rejeita cobertura inferior a 90% dos códigos IBGE ou regressões substanciais em relação à captura anterior. Revise o diff, quantidades, códigos sem correspondência, data e fonte antes do commit. Não promova competências parciais apenas por serem mais recentes. Os endpoints legados de distribuidoras e tarifas permanecem inalterados.

## Busca avançada de tarifas

`GET /tarifas/filtro` — endpoint público somente leitura, independente do cache residencial legado. Todos os parâmetros são opcionais e combinados por E lógico (AND).

| Parâmetro | Significado / padrão |
|---|---|
| `uf` | Sigla de duas letras da UF, conforme cobertura observada |
| `distribuidora` | Nome parcial da distribuidora |
| `classe` | Rótulo exato da classe ANEEL, por exemplo, `Residencial` |
| `subclasse` | Rótulo exato da subclasse ANEEL, por exemplo, `Residencial` ou `Baixa Renda` |
| `subgrupo` | Subgrupo exato, por exemplo, `B1`, `B2`, `A4` |
| `modalidade` | Modalidade exata, por exemplo, `Convencional`, `Branca`, `Azul`, `Verde` |
| `posto` | Posto tarifário exato, por exemplo, `Ponta`, `Fora ponta`, `Intermediário` |
| `unidade` | `R$/kWh` ou `R$/kW` (codifique caracteres especiais na URL) |
| `pagina` | Inteiro de 1 a 10000; padrão 1 |
| `limite` | Inteiro de 1 a 100; padrão 50 |

As comparações textuais ignoram diferenças de maiúsculas/minúsculas e acentos. Os rótulos seguem a base oficial; valores textuais válidos desconhecidos não retornam correspondências. Campos omitidos não restringem resultados. Os registros são ordenados de forma determinística por distribuidora, CNPJ e demais campos retornados. Registros idênticos são deduplicados; períodos de vigência, subclasses, resoluções e postos tarifários distintos permanecem separados. A paginação é consistente dentro da mesma versão do cache; verifique `fonte.data_coleta` caso o cache mude entre páginas.

Exemplo:

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/filtro?uf=DF&subgrupo=B1&subclasse=Residencial&modalidade=Branca&posto=Ponta&limite=1'
```

Exemplo de resposta da captura ANEEL de 28 de dezembro de 2026 (valores e metadados mudam com atualizações oficiais):

<details>
<summary><strong>Ver JSON — busca avançada de tarifas</strong></summary>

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

- **Cobertura:** [base oficial de tarifas de aplicação da ANEEL](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), registros comuns de consumo (`DscDetalhe` e `SigAgenteAcessante` iguais a `Não se aplica`); exclui geração, SCEE, APE, outras categorias de detalhe especial, tarifas de base econômica e unidades não suportadas. Inclui rótulos de tarifas convencionais, horárias e sociais quando publicados, mas não calcula descontos ou elegibilidade.
- **Unidades:** valores oficiais em R$/MWh são divididos por 1.000; tarifas de demanda em R$/kW permanecem inalteradas. TE e TUSD são valores oficiais separados, com sinal (alguns componentes de tarifas sociais podem ser negativos). Não some tarifas de demanda e energia nem as trate como preços finais com impostos, taxas ou bandeiras. Resolução oficial ausente é retornada como null; nenhuma resolução é inferida. Cobertura estadual desconhecida é uma lista vazia.
- **Vigência:** início e fim inclusivos no fuso horário de Brasília. Este endpoint não fornece tarifas históricas. O cache alimentado por leitura contínua do CSV é atualizado na inicialização e a cada 24 horas, com nova tentativa em um minuto após falha; um cache previamente validado pode ser utilizado por até sete dias corridos, respeitando a vigência na data atual. Tarifas com início nos sete dias seguintes são mantidas internamente para lidar com mudanças de data. A resposta expõe datas de coleta e geração da base; `X-Tariff-Source` identifica o CSV em tempo real (`aneel-csv`) ou a captura versionada de inicialização (`aneel-snapshot`), e `X-Tariff-Data-Date` identifica sua data de coleta. A captura oficial validada de inicialização é utilizável por até sete dias corridos, com as mesmas verificações de vigência por registro; dados em tempo real a substituem atomicamente. Durante a manutenção, execute `node scripts/updateAdvancedTariffSnapshot.js` e `npm test` para atualizar a captura pelo menos semanalmente, após verificar a fonte e o diff. A captura inicial é datada de 2026-12-28. As capturas de inicialização avançada e histórica foram atualizadas em conjunto a partir do CSV oficial gerado em 2026-12-31 (4.950 registros avançados na janela de vigência e 90.423 registros históricos de 115 distribuidoras). Esta atualização de manutenção não comprova o funcionamento das consultas em tempo real à ANEEL a partir do Render.
- **Erros:** HTTP 400 para parâmetros inválidos, desconhecidos ou repetidos; HTTP 200 com lista `dados` vazia quando não há correspondência ou a página está fora do intervalo; HTTP 503 com `Retry-After` se o cache separado estiver indisponível ou vencido. Importações malsucedidas não substituem um cache válido. Nenhuma requisição pública dispara download da fonte.
- **Compatibilidade:** os endpoints existentes `/distribuidoras/*` mantêm seu comportamento residencial B1 convencional, campos e metodologia de projeção.

## Consulta histórica de tarifas (TE/TUSD)

`GET /tarifas/historico` retorna registros oficiais de tarifas de aplicação cujo intervalo de vigência inclui a data solicitada (ambos os limites inclusivos). O cruzamento dos resultados é feito pelo CNPJ exato de 14 dígitos, não por um nome de distribuidora que pode ter mudado. Use a identificação de distribuidoras para obter o CNPJ quando necessário.

| Parâmetro | Obrigatório | Descrição |
|---|---|---|
| `cnpj` | Sim | 14 dígitos (inclusive zeros à esquerda) ou CNPJ com máscara padrão |
| `data` | Sim | Data de calendário válida, ISO AAAA-MM-DD, sem datas futuras (horário de Brasília) |
| `classe`, `subclasse`, `subgrupo`, `modalidade`, `posto` | Não | Rótulos oficiais exatos, sem distinção de maiúsculas/minúsculas ou acentos |
| `unidade` | Não | R$/kWh (energia) ou R$/kW (demanda) |
| `pagina`, `limite` | Não | Inteiros positivos: padrões 1 e 50; máximos 10000 e 100 |

É aceito apenas um valor por parâmetro. Parâmetros desconhecidos, formatos de CNPJ inválidos, datas inválidas ou futuras e paginação inválida retornam HTTP 400. Não é atribuída cobertura geográfica atual aos registros históricos.

Exemplo: tarifa residencial B1 convencional da Neoenergia Brasília em 1º de junho de 2024:

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/historico?cnpj=07522669000192&data=2024-06-01&classe=Residencial&subclasse=Residencial&subgrupo=B1&modalidade=Convencional'
```

Exemplo da base oficial coletada em 28 de dezembro de 2026:

<details>
<summary><strong>Ver JSON — consulta histórica</strong></summary>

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

- **Fonte:** [base de tarifas de aplicação da ANEEL](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), [dicionário de dados](https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/2d3478e0-8aa0-4cd4-81a7-5f8967cd8804/download/dd-tarifas-por-distribuidora.pdf), [exemplo de Resolução Homologatória 3.276/2023](https://www2.aneel.gov.br/cedoc/reh20233276.pdf). Cada registro preserva a resolução de origem.
- **Unidades e cobertura:** os mesmos filtros de tarifas comuns de aplicação da busca avançada de tarifas vigentes; TE e TUSD em R$/MWh são divididas por 1.000; tarifas de demanda em R$/kW permanecem inalteradas. Inclui componentes tarifários oficiais negativos quando publicados; exclui categorias de detalhe especial, tarifas de base econômica, geração e unidades não suportadas. Não calcula contas finais, bandeiras, impostos, custos mínimos, descontos ou elegibilidade.
- **Cobertura histórica:** 90.416 registros distintos que atendem aos critérios, referentes a 115 CNPJs na captura de 28 de dezembro de 2026. A primeira e a última vigência observadas são limites globais da base, não garantia de cobertura contínua para qualquer distribuidora. Podem existir registros com fim de vigência futuro, mas datas futuras de consulta são rejeitadas. É utilizada a revisão publicada mais recente da base; a API não recria o que era conhecido em uma data de publicação passada.
- **Registros ausentes e sobrepostos:** HTTP 200 com lista vazia e `situacao` igual a `cnpj_sem_registros`, `sem_vigencia_na_data` ou `sem_correspondencia_aos_filtros` quando não há dados elegíveis; isso não significa tarifa zero. Uma página além dos resultados é vazia e mantém o total original. Duplicidades exatas são removidas; registros/resoluções distintos com vigências sobrepostas são preservados, sem seleção ou soma arbitrária. Filtre e examine a resolução e a vigência antes de usar qualquer resultado.
- **Atualização:** o índice histórico é construído a partir do mesmo fluxo diário limitado do CSV oficial utilizado pelo cache tarifário avançado. Não baixa dados por requisição. Importações incompletas, inválidas ou com regressão substancial são rejeitadas; um índice previamente validado em memória é mantido por até sete dias. Na inicialização, uma captura oficial compactada e validada (`data/tarifas-historicas-snapshot.txt`) é aceita somente se coletada nos últimos sete dias; a importação diária em tempo real a substitui atomicamente. Se não houver captura recente nem importação completa em tempo real, o endpoint histórico retorna HTTP 503 com `Retry-After: 60`. Os endpoints de tarifas vigentes mantêm sua contingência separada. O agendador existente repete importações malsucedidas. Atualize a captura histórica versionada como parte da manutenção usando `node scripts/updateHistoricalTariffSnapshot.js` e revise a data oficial de geração, cobertura, quantidade de registros e validação de ida e volta antes do commit.
- **Cabeçalhos:** `X-Tariff-Source` é `aneel-csv` (importação em tempo real) ou `aneel-snapshot` (captura de inicialização validada); `X-Tariff-Data-Date` informa a data real de coleta. Nenhuma alteração nos endpoints ou tarifas existentes.

## Evolução histórica de tarifas por período

`GET /tarifas/evolucao` retorna uma série cronológica dos intervalos oficiais de vigência de TE/TUSD que intersectam o período solicitado (limites inclusivos). Reutiliza o índice histórico e exige um único CNPJ e as seis dimensões tarifárias, evitando misturar categorias ou unidades incomparáveis.

| Parâmetro | Obrigatório | Descrição |
|---|---|---|
| `cnpj` | Sim | CNPJ exato de 14 dígitos ou com máscara padrão |
| `data_inicio`, `data_fim` | Sim | Datas ISO AAAA-MM-DD inclusivas; início ≤ fim; nenhuma futura (horário de Brasília) |
| `classe`, `subclasse`, `subgrupo`, `modalidade`, `posto` | Sim | Rótulos oficiais exatos, sem distinção de maiúsculas/minúsculas ou acentos (incluindo `Não se aplica` quando aplicável) |
| `unidade` | Sim | `R$/kWh` ou `R$/kW` |
| `pagina`, `limite` | Não | Inteiros, padrões 1 e 50; máximos 10000 e 100 |

Exemplo: Neoenergia Brasília, residencial B1 convencional, de 1º de junho de 2024 a 31 de maio de 2025.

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

Exemplo de resposta da captura oficial de 28 de dezembro de 2026:

<details>
<summary><strong>Ver JSON — evolução histórica</strong></summary>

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

- **Intervalos:** preservam `inicio_vigencia`, `fim_vigencia` e resolução originais; `inicio_intervalo` e `fim_intervalo` são recortados ao período solicitado. Ordenação por início/fim recortados e depois pelo registro canônico; a paginação é por registro, não por dia.
- **Cobertura:** calculada sobre todo o período filtrado antes da paginação. `dias_sem_registro`, `dias_com_um_registro` e `dias_com_multiplos_registros` dividem o total de dias solicitados; `lacunas` e `sobreposicoes` listam intervalos contíguos com limites inclusivos. Registros oficiais distintos, inclusive com valores iguais, são preservados, sem escolher uma resolução arbitrariamente. Ausência de registro não equivale a tarifa zero e sobreposições não devem ser somadas. Não há interpolação, média, inferência de tarifas ou cálculo percentual de reajuste.
- **HTTP 200:** `encontrado` ou resultado vazio com `cnpj_sem_registros`, `sem_correspondencia_aos_filtros` ou `sem_vigencia_no_intervalo`. Páginas além dos resultados ficam vazias, mas mantêm a cobertura e os totais. **HTTP 400:** entrada ausente, malformada, repetida ou não suportada, datas/unidades/paginação inválidas. **HTTP 503:** índice histórico indisponível/vencido, `Retry-After: 60`.
- **Fonte e unidades:** mesma [base de tarifas de aplicação da ANEEL](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), cobertura, unidades de TE/TUSD com sinal, validade de sete dias, importação diária e captura de inicialização validada do endpoint histórico. A resposta inclui datas das fontes, limites observados da base e `X-Tariff-Source`/`X-Tariff-Data-Date`. Sem download por requisição, cálculo de conta final, tributos, bandeiras ou inferência geográfica. Os endpoints existentes permanecem inalterados.

## Comparação tarifária entre distribuidoras

`GET /tarifas/comparacao` compara tarifas oficiais de aplicação em uma única data de vigência inclusiva, utilizando o mesmo índice histórico para todas as distribuidoras solicitadas. Todos os parâmetros abaixo são obrigatórios, com um único valor por parâmetro:

| Parâmetro | Significado |
|---|---|
| `cnpjs` | 2–10 CNPJs distintos separados por vírgulas, 14 dígitos ou máscara padrão; duplicidades após normalização são rejeitadas |
| `data` | Data válida não futura (AAAA-MM-DD, Brasília) |
| `classe`, `subclasse`, `subgrupo` | Classe, subclasse e subgrupo exatos |
| `modalidade`, `posto` | Modalidade e posto tarifário exatos |
| `unidade` | R$/kWh ou R$/kW |

Os filtros textuais ignoram maiúsculas/minúsculas e acentos. Parâmetros desconhecidos/repetidos, listas inválidas, datas inválidas e dimensões ausentes retornam HTTP 400. Não há paginação nem valores padrão implícitos; a ordem dos resultados segue os CNPJs informados.

Exemplo: tarifas residenciais B1 convencionais da Neoenergia Brasília e da Âmbar Roraima em 1º de janeiro de 2025.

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

Exemplo de resposta da captura oficial de 28 de dezembro de 2026 (as datas da fonte podem variar):

<details>
<summary><strong>Ver JSON — comparação entre distribuidoras</strong></summary>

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

- **HTTP 200:** uma entrada por CNPJ solicitado. `encontrado` significa exatamente um registro correspondente; `te_tusd` é a soma com sinal dos componentes oficiais TE e TUSD arredondada a oito casas decimais na unidade solicitada. Ausências retornam `cnpj_sem_registros`, `sem_vigencia_na_data` ou `sem_correspondencia_aos_filtros`. Múltiplos registros distintos retornam `multiplos_registros`; consulte o endpoint histórico para todos os candidatos. Entradas ausentes ou ambíguas possuem `tarifa` e `te_tusd` nulos, nunca uma tarifa presumida. `comparacao_completa` é verdadeiro somente quando cada CNPJ solicitado tem exatamente uma correspondência.
- **HTTP 503:** cache histórico indisponível ou com mais de sete dias corridos; `Retry-After: 60`. Utiliza o mesmo [conjunto oficial de tarifas de aplicação da ANEEL](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), atualização diária, captura de inicialização, metadados de fonte e cabeçalhos de proveniência do endpoint histórico. Não realiza download por requisição.
- **Limitações:** comparação informativa apenas dos componentes homologados, não um ranking, conta final, impostos, bandeiras, subsídios, consumo real ou recomendação de troca de distribuidora. Não presume elegibilidade ou cobertura territorial. Categorias e unidades diferentes não podem ser misturadas em uma solicitação. Os endpoints existentes permanecem inalterados.

## Análise de medições reais de energia

POST `/tarifas/consumo/medicoes` e a ferramenta MCP `analyze_energy_measurements` recebem energia efetivamente medida pelo cliente (não potência nominal ou leitura acumulada), usando a tarifa residencial B1 convencional vigente em cada data local e bandeira oficial quando aplicável.

| Campo | Regras |
|---|---|
| `cnpj` | CNPJ da distribuidora |
| `bandeira_aplicavel` | Booleano obrigatório; informe true quando a bandeira oficial se aplicar |
| `fuso_horario` | Fuso IANA brasileiro suportado; padrão America/Sao_Paulo (lista no Swagger) |
| `medicoes` | 1–50 intervalos, até 31 datas distintas e 1.000.000.000 Wh somados |
| `dispositivo` | ID de 1–64 caracteres ASCII alfanuméricos, ponto, sublinhado, dois-pontos ou hífen |
| `inicio`, `fim` | ISO 8601 com segundos e offset explícito ou Z; até 3 casas de milissegundo |
| `consumo_wh` | Wh inteiros não negativos |

Cada intervalo é semiaberto [início, fim), contido em uma única data no fuso informado; fim exatamente à meia-noite é aceito. Divida intervalos que cruzem meia-noite apenas quando houver medições reais dos subintervalos. Duplicatas e sobreposições no mesmo dispositivo, datas futuras e campos inválidos retornam 400. Medidores diferentes podem se sobrepor no tempo: some apenas medidores independentes, nunca o medidor geral junto com seus submetidores.

```bash
curl -X POST 'https://tarifas-energia-api.onrender.com/tarifas/consumo/medicoes' \
  -H 'Content-Type: application/json' \
  -d '{"cnpj":"07522669000192","bandeira_aplicavel":true,"fuso_horario":"America/Sao_Paulo","medicoes":[{"dispositivo":"ar","inicio":"2025-08-01T08:00:00-03:00","fim":"2025-08-01T10:00:00-03:00","consumo_wh":1800},{"dispositivo":"ar","inicio":"2025-08-01T10:00:00-03:00","fim":"2025-08-01T12:00:00-03:00","consumo_wh":2400},{"dispositivo":"ar","inicio":"2025-08-01T12:00:00-03:00","fim":"2025-08-01T14:00:00-03:00","consumo_wh":2600},{"dispositivo":"ar","inicio":"2025-08-01T14:00:00-03:00","fim":"2025-08-01T16:00:00-03:00","consumo_wh":2200}]}'
```

Referência histórica (Neoenergia Brasília, 01/08/2025): TE 0,39062 + TUSD 0,35274 + bandeira vermelha patamar 2 de 0,07877 = R$ 0,82213/kWh ([REH 3.406/2024](https://www2.aneel.gov.br/cedoc/reh20243406ti.pdf), [bandeiras ANEEL](https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42)). Exemplo: 9 kWh, **R$ 7,40**; custos por intervalo R$ 1,48, 1,97, 2,14 e 1,81. Valores arredondados independentemente; os ajustes reconciliam a soma de intervalos/dispositivos com o total.

A resposta retorna `estimativa_completa`, consumo total em Wh/kWh, ranking decrescente por dispositivo (empate pelo ID), participação, medições na ordem de entrada com datas de referência e horários em UTC, tarifa/bandeira e respectivas fontes em `referencias`. Se uma referência necessária estiver ausente ou ambígua, o custo agregado é nulo; medições e custos válidos permanecem disponíveis. Cache indisponível: 503; corpo inválido: 400; tipo de mídia incorreto: 415. Sem preenchimento de lacunas, extrapolação, armazenamento de telemetria, conexão direta a equipamentos ou controle remoto. Use IDs não sensíveis. Não inclui impostos, disponibilidade, iluminação pública e outras cobranças: não é fatura.

Integrações possíveis: ESP32, Shelly, Sonoff, Home Assistant e painéis próprios, mediante adaptação das leituras para o JSON acima. Veja [Swagger](https://tarifas-energia-api.onrender.com/docs) para experimentar.

## Perfil de consumo por múltiplos equipamentos

POST `/tarifas/consumo/equipamentos` estima o perfil B1 residencial convencional usando uma única distribuidora, data e bandeira oficial opcional. A ferramenta MCP `estimate_equipment_profile` aceita o mesmo JSON. Não coleta telemetria, não estima potência por conta própria e não controla dispositivos.

| Entrada | Regra |
|---|---|
| `cnpj`, `data` | CNPJ exato e data de referência YYYY-MM-DD não futura |
| `bandeira_aplicavel` | Booleano: true inclui bandeira oficial quando aplicável; false exclui (não determina elegibilidade) |
| `equipamentos` | Array de 1–50 grupos; consumo mensal total até 1.000.000 kWh |
| `id`, `nome` de cada grupo | ID ASCII único de 1–64 (letras/dígitos/ponto/underscore/dois-pontos/hífen), nome de 1–80 sem controles ou espaços nas extremidades; use nomes não sensíveis |
| `quantidade`, `dias` | Inteiros JSON de 1–1000 unidades e 1–31 dias de uso no mês suposto |
| `potencia_w`, `horas_por_dia` | Strings decimais de 0–100000 W e 0–24 h, até três casas decimais; potência média por unidade |

Exemplo: dois aparelhos de ar-condicionado de 900 W, 4 h/dia, e um chuveiro de 5.500 W, 0,5 h/dia, por 30 dias.

```bash
curl -X POST 'https://tarifas-energia-api.onrender.com/tarifas/consumo/equipamentos' \
  -H 'Content-Type: application/json' \
  -d '{"cnpj":"07522669000192","data":"2025-08-01","bandeira_aplicavel":true,"equipamentos":[{"id":"chuveiro","nome":"Chuveiro","quantidade":1,"potencia_w":"5500","horas_por_dia":"0.5","dias":30},{"id":"ar","nome":"Ar-condicionado","quantidade":2,"potencia_w":"900","horas_por_dia":"4","dias":30}]}'
```

Na referência histórica ANEEL de 01/08/2025 (Neoenergia Brasília, [REH 3.406/2024](https://www2.aneel.gov.br/cedoc/reh20243406ti.pdf), [bandeiras oficiais](https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42)), TE + TUSD + vermelha patamar 2 = R$ 0,82213/kWh.

| Ranking | Grupo | kWh/mês | Participação | Custo mensal |
|---|---|---:|---:|---:|
| 1 | Ar-condicionado (2 unidades) | 216 | 72,36% | R$ 177,58 |
| 2 | Chuveiro | 82,5 | 27,64% | R$ 67,83 |
| Total | 3 unidades | 298,5 | 100% | R$ 245,41 |

Projeção anual: 3.582 kWh e R$ 2.944,87. Consumo mensal = quantidade × potência média × horas/dia × dias / 1000. O anual repete 12 meses idênticos com preço de referência, sem previsão. Ranking por consumo agregado do grupo (empates preservam ordem de entrada); percentuais arredondados separadamente podem não somar exatamente 100%. Se total zero, participação e maior consumidor nulos. Custos arredondados independentemente aos centavos; ajustes mensais/anuais reconciliam a soma dos grupos com o total. Se tarifa ou bandeira solicitada ausente, inválida ou ambígua, custos e ajustes nulos, mas consumo e ranking disponíveis. Cache indisponível: HTTP 503; entrada inválida: 400; tipo de conteúdo incorreto: 415. A resposta contém fontes, `estimativa_completa`, totais, `equipamentos` ordenados e `maior_consumidor_id`. Não é fatura final: exclui tributos, disponibilidade, iluminação pública e demais cobranças. Veja o [Swagger](https://tarifas-energia-api.onrender.com/docs) para o esquema completo.

## Economia energética e retorno do investimento

Compare a troca de equipamentos ou hábitos usando a mesma tarifa oficial B1 residencial convencional (mesmo CNPJ e data). Use POST `/tarifas/simulacao/economia` para economia ou POST `/tarifas/simulacao/retorno` com custo incremental de compra/instalação. Operações somente leitura. A ferramenta MCP `simulate_energy_savings` aceita o mesmo corpo, com investimento opcional.

| Entrada | Regra |
|---|---|
| `cnpj`, `data` | CNPJ exato da distribuidora e data não futura no formato YYYY-MM-DD |
| `dias` | Inteiro JSON de 1–31 dias; período mensal de uso para ambos os cenários |
| `atual`, `proposto` | Cada objeto contém apenas `potencia_w` (0–100000 W) e `horas_por_dia` (0–24), strings decimais com até 3 casas |
| `bandeira_aplicavel` | Booleano JSON: true inclui a bandeira oficial quando aplicável; false exclui da estimativa, não determina elegibilidade |
| `investimento_reais` | Obrigatório apenas em retorno (0–10000000 reais, string decimal com até duas casas) |

Exemplo: equipamento de 1.500 W versus 900 W, seis horas ao dia durante 30 dias, investimento incremental de R$ 600. Para consultar apenas economia, altere o endpoint para `economia` e retire `investimento_reais`.

```bash
curl -X POST 'https://tarifas-energia-api.onrender.com/tarifas/simulacao/retorno' \
  -H 'Content-Type: application/json' \
  -d '{"cnpj":"07522669000192","data":"2025-08-01","dias":30,"bandeira_aplicavel":true,"atual":{"potencia_w":"1500","horas_por_dia":"6"},"proposto":{"potencia_w":"900","horas_por_dia":"6"},"investimento_reais":"600"}'
```

Referência histórica: Neoenergia Brasília, 01/08/2025 ([REH ANEEL 3.406/2024, tabela 2](https://www2.aneel.gov.br/cedoc/reh20243406ti.pdf) e [bandeiras oficiais](https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42)), TE 0,39062 + TUSD 0,35274 + vermelha patamar 2 de 0,07877 = R$ 0,82213/kWh. Atual: 270 kWh, R$ 221,98; proposto: 162 kWh, R$ 133,19. Economia: 108 kWh (40%), R$ 88,79/mês e R$ 1.065,48/ano; retorno simples 6,76 meses.

Energia = watts × horas/dia × dias / 1000. Economia com sinal (atual menos proposto); o ano repete 12 períodos mensais idênticos ao preço fixo de referência, sem previsão. Retorno = investimento incremental / economia mensal não arredondada; se economia não positiva, retorno nulo. Percentual nulo se consumo atual zero ou razão fora da precisão numérica segura; retorno fora da precisão informa `fora_limite_numerico`. Valores monetários arredondados independentemente aos centavos (meios afastados de zero); o anual pode diferir de 12 × mensal exibido. Se tarifa ou bandeira solicitada ausente, inválida (incluindo componentes negativos) ou ambígua, valores monetários nulos, consumo físico disponível. Cache ausente/expirado: HTTP 503; entrada inválida: 400; tipo de conteúdo errado: 415. A resposta traz dados de fonte, tarifa, bandeira e sua origem, cenários, economia e retorno opcional. Sem tributos, custo de disponibilidade, iluminação pública, descontos, financiamento, manutenção, depreciação ou demais cobranças. Não representa fatura final nem garantia de investimento.

Integrações: IoT e casas inteligentes, comparadores de equipamentos, painéis energéticos e assistentes de IA. [JSON completo e esquemas no Swagger](https://tarifas-energia-api.onrender.com/docs).

## Calculadora de consumo por equipamento

`GET /tarifas/consumo/equipamento` estima o consumo de um equipamento a partir da potência ativa média e do uso informados, e calcula somente o custo regulado TE + TUSD em uma data de referência. Utiliza CNPJ exato e tarifa B1 residencial convencional (classe/subclasse Residencial, posto Não se aplica, R$/kWh), do cache histórico de tarifas oficiais.

| Parâmetro obrigatório | Significado |
|---|---|
| `cnpj` | CNPJ da distribuidora, 14 dígitos ou máscara padrão |
| `data` | Data de vigência não futura, AAAA-MM-DD (Brasília) |
| `potencia_w` | Potência ativa média em watts, 0–100000, até 3 casas decimais |
| `horas_por_dia` | Horas de uso por dia, 0–24, até 3 casas decimais |
| `dias` | Dias de uso, inteiro de 1 a 31 |

Use ponto decimal, sem notação exponencial, e um único valor por parâmetro. A API não presume a potência do equipamento; informe a média medida ou uma aproximação explícita. Cálculo: kWh = watts × horas/dia × dias / 1000; valor estimado em reais = kWh × (TE + TUSD), arredondado aos centavos apenas ao final (meios afastados de zero).

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/consumo/equipamento?cnpj=07522669000192&data=2025-01-01&potencia_w=1200&horas_por_dia=8&dias=30'
```

Na captura oficial de 28/12/2026, a referência histórica tem TE de 0,39062 e TUSD de 0,35274 R$/kWh (REH 3.406/2024). O exemplo resulta em 288 kWh e R$ 214,09. A resposta inclui `estimativa_completa`, `dados` (entradas, consumo, situação/quantidade de correspondências, tarifa original, soma tarifária, valor estimado e moeda), `metodologia` e `fonte` (origem, coleta e vigência). Veja o [esquema e exemplo completo de resposta](https://tarifas-energia-api.onrender.com/docs).

- **200:** entrada válida; uma única tarifa correspondente produz a estimativa. Tarifa ausente ou ambígua preserva o consumo calculado, mas retorna null para tarifa, soma e custo, inclusive com consumo zero.
- **400:** parâmetros ausentes, repetidos, malformados, não suportados ou fora dos limites.
- **503:** cache ausente, vencido ou com data futura; tente novamente após 60 segundos. Nenhuma solicitação atualiza o cache.
- **Limitações:** aplica uma tarifa de referência a todo o uso informado; dias não representam um ciclo de faturamento datado. Sem bandeiras, impostos, custo de disponibilidade, demanda, descontos ou outros encargos; não é a fatura final. Potência e uso reais podem variar. Fonte: [tarifas de aplicação ANEEL](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica).

## Projeção de consumo mensal

`GET /tarifas/consumo/projecao` extrapola o consumo acumulado observado desde o início do ciclo de faturamento, considerando uma média diária constante. Serve, por exemplo, para um medidor IoT ou aplicativo que acompanha quanto já foi consumido no ciclo. Não é uma previsão estatística.

| Parâmetro obrigatório | Significado |
|---|---|
| `cnpj` | CNPJ exato da distribuidora, 14 dígitos ou máscara padrão |
| `data` | Data de referência da tarifa, AAAA-MM-DD, não futura (Brasília) |
| `inicio_ciclo` | Primeiro dia completo do ciclo e da observação |
| `fim_ciclo` | Último dia do ciclo, inclusivo; pode ser futuro |
| `fim_observacao` | Último dia completo já observado, inclusivo, dentro do ciclo e não futuro |
| `consumo_kwh` | Consumo acumulado em kWh desde o início até o fim da observação, 0–1000000, até três casas decimais |

Todas as datas usam AAAA-MM-DD e são inclusivas; o ciclo admite 1–62 dias (limite da API, não regra regulatória). Use ponto decimal, sem notação exponencial e apenas um valor por parâmetro. Exemplo: 100 kWh em 10 dias de um ciclo de 31 dias de janeiro de 2025.

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/consumo/projecao?cnpj=07522669000192&data=2025-01-01&inicio_ciclo=2025-01-01&fim_ciclo=2025-01-31&fim_observacao=2025-01-10&consumo_kwh=100'
```

Resultado com a captura oficial de 28/12/2026: 10 kWh/dia, 21 dias restantes, 310 kWh projetados e R$ 230,44 (TE 0,39062 + TUSD 0,35274 R$/kWh; REH 3.406/2024). A resposta contém `estimativa_completa`, `dados` com datas, dias, consumo observado, `media_diaria_kwh`, `consumo_projetado_kwh`, situação, quantidade de registros, tarifa original, `te_tusd`, `valor_estimado` e moeda, além de `metodologia` e `fonte`. Veja o [JSON completo e esquema no Swagger](https://tarifas-energia-api.onrender.com/docs).

- **Método:** média = consumo observado / dias observados; projeção = média × dias do ciclo. Consumo exibido com até três decimais, custo em reais com dois decimais; arredondamento ao mais próximo, meios afastados de zero. O custo usa a razão não arredondada.
- **200:** tarifa exata B1 residencial convencional em R$/kWh na data de referência; se ausente ou ambígua, mantém a projeção e retorna tarifa, soma e custo nulos, mesmo para consumo zero.
- **400:** parâmetro ausente, repetido, inválido, desconhecido ou fora dos limites.
- **503:** cache histórico indisponível, vencido ou com data futura; `Retry-After: 60`. Sem forçar atualização.
- **Limites:** pressupõe consumo diário constante e uma única tarifa de referência para todo o ciclo, não prevê variação de consumo ou tarifas futuras. Não inclui bandeiras, impostos, consumo mínimo, descontos ou demais cobranças; não equivale à fatura. Se a observação cobre todo o ciclo, a projeção coincide com o consumo observado. Fonte: [tarifas de aplicação ANEEL](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica).

## Estimativa tarifária residencial detalhada

`GET /tarifas/consumo/residencial` calcula os componentes regulados separadamente, em reais, para uma unidade residencial B1 convencional e uma data de referência. É uma estimativa de consumo informado, não uma fatura nem uma previsão. A consulta exige confirmação de que a bandeira se aplica à unidade (por exemplo, unidade elegível no Sistema Interligado Nacional); não infere aplicabilidade a partir do CNPJ.

| Parâmetro obrigatório | Significado |
|---|---|
| `cnpj` | CNPJ exato da distribuidora, 14 dígitos ou máscara padrão |
| `data` | Data válida AAAA-MM-DD, não futura (Brasília); determina tarifa e competência da bandeira |
| `consumo_kwh` | Consumo informado em kWh, 0–1000000, até três casas decimais, ponto decimal |
| `bandeira_aplicavel` | Texto literal `true`, somente se a unidade estiver sujeita à bandeira; caso contrário, não utilize esta simulação |

Um valor por parâmetro, sem notação exponencial. Classe e subclasse Residencial, subgrupo B1, modalidade Convencional, posto Não se aplica e unidade R$/kWh são fixos. Exemplo histórico verificável: 300 kWh na Neoenergia Brasília em 01/08/2025.

```bash
curl 'https://tarifas-energia-api.onrender.com/tarifas/consumo/residencial?cnpj=07522669000192&data=2025-08-01&consumo_kwh=300&bandeira_aplicavel=true'
```

| Componente | R$/kWh | Valor (R$) |
|---|---:|---:|
| TE | 0,39062 | 117,19 |
| TUSD | 0,35274 | 105,82 |
| Bandeira vermelha patamar 2 | 0,07877 | 23,63 |
| Total | 0,82213 | 246,64 |

Fonte do exemplo: [REH 3.406/2024, tabela 2](https://www2.aneel.gov.br/cedoc/reh20243406ti.pdf), tarifa B1 convencional e [acionamento oficial ANEEL](https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42), competência 2025-08 (R$ 78,77/MWh = R$ 0,07877/kWh). A resposta contém `estimativa_completa`, `dados` com tarifa original, bandeira, componentes `valor_te`, `valor_tusd`, `valor_bandeira`, `tarifa_total_kwh`, `valor_estimado`, `ajuste_arredondamento`, situações de cada fonte, moeda, `metodologia`, `fonte` e `fonte_bandeira` (competência, URL, origem). Veja [JSON completo e esquema no Swagger](https://tarifas-energia-api.onrender.com/docs).

- **Método:** consumo × cada tarifa e consumo × soma das tarifas, em aritmética inteira de precisão fixa; valores monetários arredondados separadamente aos centavos (meios afastados de zero). `ajuste_arredondamento` = total menos soma dos componentes arredondados, podendo ser ±R$ 0,01. Não é taxa ou cobrança.
- **200:** conserva valores conhecidos se houver tarifa ou bandeira ausente, inválida ou ambígua; total, tarifa total e ajuste ficam nulos quando incompletos, mesmo com consumo zero. Verde confirmado é zero; mês ausente não é verde. O acionamento oficial tem precedência sobre anúncio oficial específico, somente quando vigente; nenhum mês futuro é inferido.
- **400:** entrada ausente, repetida, inválida, desconhecida, fora dos limites ou aplicabilidade não confirmada.
- **503:** cache tarifário histórico indisponível, vencido ou futuro; `Retry-After: 60`. Não força atualização de cache.
- **Limites:** uma única data e competência para todo o consumo; sem rateio entre mudanças de tarifa ou meses. Sem tributos, CIP, custo mínimo de disponibilidade, subsídios, descontos, compensação de geração distribuída ou demais cobranças. Não avalia elegibilidade. Limite técnico de magnitude por componente tarifário R$ 1.000.000/kWh para impedir perda de precisão em dados corrompidos, não limite regulatório. O cache de bandeiras é a série oficial mantida pela API; a origem e competência são retornadas, sem inventar data de coleta específica. A consulta anterior `POST /distribuidoras/projecao` mantém seu contrato.

## Simulação de tarifa branca

`GET /tarifas/simulacao/branca` compara, sem alterar estado, a tarifa branca horária e a tarifa convencional padrão para o mesmo consumo informado, distribuidora, categoria e data de vigência.

| Parâmetro (todos obrigatórios) | Significado |
|---|---|
| `cnpj` | Um CNPJ exato da distribuidora (14 dígitos ou máscara padrão) |
| `data` | Data de referência não futura (AAAA-MM-DD, Brasília) |
| `classe`, `subclasse`, `subgrupo` | Categoria exata; subgrupos B1, B2 ou B3 |
| `ponta_kwh`, `intermediario_kwh`, `fora_ponta_kwh` | Consumo explícito por posto, em kWh, 0–1.000.000 cada, até três casas decimais com ponto; total deve ser positivo |

Todos os parâmetros aceitam um único valor. Quem realiza a consulta deve distribuir o consumo nos postos corretos da distribuidora, considerando fins de semana e feriados nacionais conforme a [ANEEL](https://www.gov.br/aneel/pt-br/assuntos/tarifas/tarifa-branca). Não presume horários nem elegibilidade. A unidade fixa é R$/kWh. O índice histórico deve conter exatamente um registro `Branca` para cada posto `Ponta`, `Intermediário`, `Fora ponta` e um registro `Convencional` para `Não se aplica`, inclusive quando um posto tiver consumo zero.

Exemplo: 300 kWh da Neoenergia Brasília, residencial B1 convencional versus branca, em 1º de janeiro de 2025.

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

Exemplo de resposta da captura oficial de 28 de dezembro de 2026 (as datas da fonte podem variar):

<details>
<summary><strong>Ver JSON — simulação de tarifa branca</strong></summary>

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

- **Cálculo:** branca = soma de kWh × (TE + TUSD) nos três postos; convencional = kWh total × (TE + TUSD) da tarifa convencional. Cada total é arredondado uma única vez aos centavos (empates para longe de zero) com aritmética decimal inteira. A diferença é convencional menos branca usando os dois totais arredondados; positiva indica componentes homologados estimados menores na branca, negativa indica maiores. Não é uma previsão de economia na conta final.
- **HTTP 200:** `simulacao_completa` é verdadeiro somente quando as quatro tarifas são únicas. Registros oficiais, resoluções, vigências, contagens e situações individuais são preservados. Tarifas ausentes ou ambíguas usam as mesmas situações dos endpoints histórico e de comparação; `multiplos_registros` indica correspondências concorrentes. Em qualquer caso incompleto, os três valores monetários estimados são nulos, nunca presumidos.
- **HTTP 400:** parâmetros inválidos/repetidos/desconhecidos, ausências, data inválida, subgrupo não suportado ou consumo fora dos limites. **HTTP 503:** cache histórico indisponível ou com mais de sete dias corridos; `Retry-After: 60`.
- **Fonte:** mesmo [conjunto oficial validado de tarifas de aplicação da ANEEL](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), cache histórico, atualização diária, captura de inicialização e cabeçalhos de proveniência de `/tarifas/historico`. Sem download por requisição. Consulte os [postos tarifários da ANEEL](https://www.gov.br/aneel/pt-br/assuntos/tarifas/entenda-a-tarifa/postos-tarifarios).
- **Limitações:** estimativa apenas dos componentes homologados TE/TUSD; não inclui tributos, bandeiras, subsídios, custo mínimo de disponibilidade, iluminação pública, rateio pelo período de faturamento, decisão de elegibilidade ou recomendação de adesão. Todo consumo informado é avaliado na data solicitada, não pela média de mudanças tarifárias. As rotas existentes permanecem inalteradas.

## Integração IoT e consulta tarifária em lote

`POST /tarifas/lote` realiza de 1 a 20 consultas tarifárias exatas de datas históricas ou atuais em uma única requisição de leitura. Não registra dados de dispositivos, não aciona atualização de cache e não exige uma conta IoT. Utiliza uma única captura histórica existente por requisição; consultas tarifárias normalizadas equivalentes compartilham uma busca dentro do lote.

Envie `Content-Type: application/json` e um corpo contendo somente `consultas`, um array de 1–20 objetos. Cada objeto deve conter exatamente os campos:

| Campo | Significado |
|---|---|
| `id` | Rótulo de correlação único no lote, de 1–64 caracteres: letras, números, ponto, sublinhado, dois-pontos ou hífen |
| `cnpj` | CNPJ exato da distribuidora (14 dígitos ou máscara padrão) |
| `data` | Data de vigência não futura (AAAA-MM-DD, Brasília) |
| `classe`, `subclasse`, `subgrupo` | Categoria tarifária exata |
| `modalidade`, `posto` | Modalidade e posto tarifário exatos |
| `unidade` | R$/kWh ou R$/kW, explícita para cada item |

Todos os campos são strings. Parâmetros na URL ou campos adicionais no corpo não são aceitos. Utilize rótulos não sensíveis, não números de série, credenciais, endereços ou dados pessoais. CNPJs, datas, categorias e unidades podem variar entre objetos; nunca são agregados ou comparados implicitamente. A correspondência textual ignora maiúsculas/minúsculas e acentos.

Exemplo: dois rótulos fictícios de medidores consultando tarifas oficiais reais da Neoenergia Brasília e Âmbar Roraima em 1º de janeiro de 2025.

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

Exemplo de resposta da captura oficial de 28 de dezembro de 2026 (as datas da fonte podem variar):

<details>
<summary><strong>Ver JSON — consulta em lote</strong></summary>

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

- **HTTP 200:** um resultado por item, na ordem de entrada, preservando `id`, CNPJ normalizado, data, situação, resolução/vigência (quando único), contagem e `te_tusd` (soma com sinal arredondada a oito casas decimais na unidade solicitada). `lote_completo` é verdadeiro somente quando todos os itens possuem tarifa única. Ausências retornam `cnpj_sem_registros`, `sem_vigencia_na_data` ou `sem_correspondencia_aos_filtros`; registros concorrentes retornam `multiplos_registros`. Itens ausentes ou ambíguos possuem `tarifa` e `te_tusd` nulos; os demais itens válidos permanecem disponíveis. Não presume nem calcula médias tarifárias.
- **HTTP 400:** campos inválidos/ausentes/adicionais, IDs duplicados, JSON malformado ou lote fora dos limites; entradas inválidas rejeitam todo o lote antes da consulta. **HTTP 415:** tipo de conteúdo não suportado. **HTTP 413:** corpo acima do limite existente de 100 KiB do parser JSON da aplicação. Erros do parser podem não ser JSON. **HTTP 503:** cache histórico indisponível ou expirado; `Retry-After: 60`. A requisição válida utiliza as mesmas [tarifas oficiais de aplicação ANEEL](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica), metadados e regras de atualização do endpoint histórico. `X-Tariff-Source` e `X-Tariff-Data-Date` identificam a captura compartilhada pelo lote.

### Exemplo: gateway IoT (Node.js 22+)

Colete leituras de ESP32, Shelly, Sonoff ou outro medidor por meio da integração local suportada pelo dispositivo e consulte tarifas por um gateway ou backend. O exemplo utiliza leituras por intervalo já normalizadas e uma data histórica; a API não comunica diretamente com hardware nem o configura. Substitua as entradas pelo consumo por intervalo verificado e pelo CNPJ/categoria/data corretos. Não exige SDK específico de fabricante nem credenciais.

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

**Orientações de integração:** use HTTPS, agrupe até 20 consultas, armazene resultados por CNPJ/categoria/unidade exatos e data de vigência, atualize periodicamente (por exemplo, diariamente) em vez de consultar a cada medição, e utilize espera progressiva limitada respeitando `Retry-After` após falhas transitórias. Não use leituras acumuladas como kWh por intervalo, não confunda watts com kWh nem multiplique kWh por R$/kW. Separe o consumo quando houver mudança tarifária; em tarifas horárias, atribua os intervalos aos postos verificados da distribuidora. Resultados ausentes, ambíguos ou expirados devem permanecer indisponíveis, nunca com preço zero. O valor monetário do exemplo considera apenas TE + TUSD, não a conta final. Não há broker MQTT, persistência de telemetria, descoberta automática de dispositivos ou controle de hardware; os endpoints existentes permanecem inalterados.

## Integração com IA via Model Context Protocol (MCP)

O servidor MCP público, somente para leitura, está disponível em **`https://tarifas-energia-api.onrender.com/mcp`**. Use um cliente nativo compatível com Streamable HTTP remoto (versão de protocolo `2025-11-25` testada com o SDK oficial TypeScript 1.32.3). Não é necessária chave de API. O MCP utiliza JSON-RPC via HTTP POST, e não parâmetros REST na URL; compartilha as capturas da ANEEL e as validações dos endpoints REST. Não há banco separado nem ferramenta de atualização do cache.

| Ferramenta MCP | Argumentos obrigatórios | Operação REST equivalente |
|---|---|---|
| `search_current_tariffs` | Nenhum; `uf`, `distribuidora`, dimensões e paginação opcionais | GET `/tarifas/filtro` |
| `get_historical_tariffs` | `cnpj`, `data`; dimensões e paginação opcionais | GET `/tarifas/historico` |
| `get_tariff_evolution` | `cnpj`, `data_inicio`, `data_fim`, seis dimensões; paginação opcional | GET `/tarifas/evolucao` |
| `compare_distributors` | `cnpjs` (array de 2–10 CNPJs distintos como strings), `data`, seis dimensões | GET `/tarifas/comparacao` |
| `simulate_white_tariff` | `cnpj`, `data`, `classe`, `subclasse`, `subgrupo` (B1/B2/B3), `ponta_kwh`, `intermediario_kwh`, `fora_ponta_kwh` | GET `/tarifas/simulacao/branca` |
| `estimate_equipment_profile` | `cnpj`, `data`, `bandeira_aplicavel`, `equipamentos` | POST `/tarifas/consumo/equipamentos` |
| `analyze_energy_measurements` | `cnpj`, `bandeira_aplicavel`, `medicoes` | POST `/tarifas/consumo/medicoes` |
| `simulate_energy_savings` | `cnpj`, `data`, `dias`, `bandeira_aplicavel`, `atual`, `proposto`; `investimento_reais` opcional | POST `/tarifas/simulacao/economia` ou `/tarifas/simulacao/retorno` |
| `batch_tariff_lookup` | `consultas` (array de 1–20 objetos, cada um contendo `id` exclusivo, `cnpj`, `data` e seis dimensões) | POST `/tarifas/lote` |

As seis dimensões são `classe`, `subclasse`, `subgrupo`, `modalidade`, `posto`, `unidade` (R$/kWh ou R$/kW). Datas no formato YYYY-MM-DD, não futuras no horário de Brasília. CNPJs são strings, preservando zeros à esquerda. A paginação utiliza inteiros `pagina` (1–10000, padrão 1) e `limite` (1–20, padrão 20). O consumo da tarifa branca utiliza strings decimais, como no exemplo REST, e não números de ponto flutuante em JSON. Consulte as seções REST correspondentes para regras de categoria, intervalos de datas e consumo.

### Conexão pelo SDK oficial (Node.js)

No diretório do projeto, depois de `npm ci`, execute o módulo ES abaixo:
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

O exemplo histórico documentado retorna TE + TUSD de 0,74336 e 0,66061 R$/kWh, respectivamente; são componentes tarifários homologados históricos, não contas finais de energia. O resultado inclui `fonte`, vigência quando aplicável e `origem_cache`. Correspondências ambíguas ou ausentes permanecem sem preço; capturas vencidas ou indisponíveis retornam erro de ferramenta, sem dados estimados.

### Protocolo e segurança

Para testar a inicialização diretamente:
```bash
curl -X POST 'https://tarifas-energia-api.onrender.com/mcp' \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1.0.0"}}}'
```

O SDK gerencia a inicialização, notificação de inicialização concluída e descoberta das ferramentas. Cada requisição contém uma única mensagem JSON-RPC (sem lotes no transporte); use `batch_tariff_lookup` para várias consultas tarifárias. Requisições subsequentes utilizam o cabeçalho `MCP-Protocol-Version` negociado. Respostas JSON sem estado de sessão; não há IDs de sessão, stream de eventos GET, acesso entre origens via navegador nem gestão de sessões por DELETE. Origin não autorizado é rejeitado (403); somente POST é aceito (405). Limite JSON de 32 KiB, sem corpos compactados (415), máximo de oito requisições simultâneas por instância e orçamento separado de rajada de 40 / 10 requisições por segundo (429 com Retry-After) e limite de 128 KiB para os dados serializados de cada ferramenta (restrinja filtros ou páginas se excedido). Os argumentos são estritamente validados; todas as nove ferramentas são anotadas como somente leitura. Sem URLs arbitrárias, comandos, operações de escrita, controle de dispositivos ou mutação do cache. A compatibilidade com cada aplicativo de IA depende do suporte a transporte e versões de protocolo MCP.

## Bandeiras tarifárias

Consulte a bandeira do mês vigente ou a série mensal disponível. Os valores são adicionais tarifários em **R$/kWh**, e não a tarifa total de energia.

```bash
curl 'https://tarifas-energia-api.onrender.com/distribuidoras/bandeira/atual'
curl 'https://tarifas-energia-api.onrender.com/distribuidoras/bandeira/historico'
```

| Campo em `dados` | Significado |
|---|---|
| `mes` | Competência mensal no formato YYYY-MM |
| `tipo` | `verde`, `amarela`, `vermelha` ou `escassez_hidrica` |
| `valor_adicional_kwh` | Adicional da bandeira, em R$/kWh |
| `patamar` | 1 ou 2, somente quando a bandeira é vermelha |

O endpoint atual retorna um objeto; o histórico, uma lista ordenada por competência. Quando a bandeira vigente não está disponível, a consulta atual retorna HTTP 503, sem presumir a bandeira verde. Veja a [metodologia](#metodologia-tarifária-e-fontes-oficiais) para fontes e regras de contingência.

## Exemplo de requisição

### Estimativa de custo de energia

`POST /distribuidoras/projecao`

Corpo da requisição:

```json
{
  "consumo_kwh": 100,
  "distribuidora_slug": "neoenergia-brasilia"
}
```

A API processa o consumo e as informações da distribuidora fornecidos para estimar os custos de energia elétrica.

## Como começar

### Pré-requisitos

- Node.js
- npm
- Git

### Instalação

```bash
git clone https://github.com/mpfarias/tarifas-energia-api.git
cd tarifas-energia-api
npm ci
```

Instale as dependências a partir do lockfile versionado; `node_modules` não é versionado.

### Iniciar a aplicação

```bash
npm start
```

Endereço local padrão:

```text
http://localhost:3000
```

### Modo de desenvolvimento

```bash
npm run dev
```

#### Respostas e erros HTTP

Todos os erros REST gerados pela aplicação retornam JSON, com o formato existente `{"sucesso":false,"erro":"..."}`. Campos específicos do domínio (inclusive conflitos de identificação) e contratos de sucesso permanecem inalterados. Rotas inexistentes retornam 404; métodos não permitidos em rotas conhecidas retornam 405 com `Allow`; OPTIONS retorna 204 com `Allow` e métodos CORS específicos da rota REST; GET também aceita HEAD sem corpo. JSON malformado retorna 400, corpo acima do limite JSON existente de 100 KiB retorna 413, codificação/charset não suportados retorna 415, e falhas internas inesperadas retornam 500 genérico, sem expor exceções. Respostas 503 de cache indisponível preservam a orientação de nova tentativa. A rota administrativa descontinuada continua retornando 410 e o MCP conserva seu formato JSON-RPC separado. Erros de infraestrutura/proxy estão fora do contrato da aplicação.

#### Proteção da API pública

As consultas REST compartilham um orçamento por instância: rajada inicial de 120 requisições, reposição contínua de 20 por segundo e até 32 requisições simultâneas (inclusive leitura do corpo). MCP tem orçamento separado: rajada de 40, 10 por segundo e oito simultâneas, preservando JSON-RPC. Ao esgotar a capacidade, HTTP 429 com `Retry-After: 1`; aguarde e use novas tentativas com intervalo variável. São proteções de capacidade compartilhada, não cotas por IP nem garantia contra DDoS; cabeçalhos de encaminhamento não são confiados e nenhum estado por cliente é armazenado. URLs REST acima de 8 KiB retornam 414. GET/HEAD da raiz e status, documentação e OPTIONS não consomem o orçamento de dados REST. As seis rotas Swagger/OpenAPI têm limite separado por instância de 120 requisições GET/HEAD por janela fixa de 10 segundos, com uma única chave compartilhada (sem identificação por IP ou usuário). HTTP 429 retorna JSON com Retry-After e no-store; operações de dados e consultas de status mantêm seus orçamentos independentes. Não é necessária chave de API.

Respostas REST públicas permitem acesso entre origens (`Access-Control-Allow-Origin: *`, sem credenciais); OPTIONS informa os métodos permitidos e Content-Type. Allow, Retry-After e cabeçalhos de origem/data tarifária são expostos. MCP não permite acesso entre origens via navegador; conserva as restrições de Origin existentes. Swagger preserva sua CSP restritiva e as respostas da aplicação omitem X-Powered-By e incluem nosniff, proteção contra enquadramento e política de referência.



#### Revisão e comunicação de segurança

O servidor HTTP limita o recebimento dos cabeçalhos a 10 segundos e da requisição a 30 segundos (408 de transporte pode não ser JSON). Todas as respostas REST POST usam no-store. A leitura do datastore ANEEL tem limites de tamanho por página/agregado e prazo total; dados inválidos ou incompletos não substituem o último cache válido. Bloqueios por capacidade são contabilizados por minuto e protocolo, sem registrar IPs ou payloads. Consulte a [revisão de riscos OWASP](docs/security-review.md) e a [política de comunicação responsável](SECURITY.md). Auditoria de dependências e análise CodeQL são executadas no CI; aprovação dos testes não constitui certificação integral de segurança.

## Inicializar o cache de dados

O estado do cache residencial é privado à instância do serviço: uma captura imutável reúne tarifas e fonte/data. Cada resposta HTTP residencial dependente do cache utiliza a mesma captura no corpo e nos cabeçalhos de proveniência; a identificação de distribuidoras consulta o mesmo provedor. Capturas vencidas ou futuras e tarifas fora da vigência são excluídas sem mutação; falhas de atualização preservam a última captura válida e atualizações simultâneas compartilham um único download. Os contratos HTTP/MCP, o agendamento e o limite de sete dias permanecem inalterados.

A aplicação inicializa o cache e atualiza os dados oficiais em segundo plano: tarifas residenciais e bandeiras a cada hora, tarifas avançadas/históricas diariamente, com novas tentativas após falhas. Atualizações simultâneas do mesmo conjunto compartilham um download. Os limites existentes de atualização e vigência permanecem aplicáveis.

**Mudança incompatível restrita à antiga rota de manutenção:** `/carregar-cache` foi descontinuada permanentemente. Responde HTTP 410 e JSON (HEAD não possui corpo) para todos os métodos HTTP suportados, sem disparar download ou alterar o cache. Não há substituto público. As 28 operações REST documentadas e as nove ferramentas MCP permanecem inalteradas. Integrações devem retirar chamadas manuais de atualização e usar `/distribuidoras/status` para verificar se o serviço está ativo; consultas tarifárias retornam 503 quando os dados necessários estão indisponíveis. `app.js` compõe as rotas HTTP sem iniciar atualizações; `index.js` controla a inicialização e o agendamento em segundo plano.

## Metodologia tarifária e fontes oficiais

- Endpoints legados de distribuidoras: somente tarifas de aplicação residenciais B1 convencionais (subclasse residencial comum, excluindo tarifas sociais e compensação de geração distribuída).
- TE e TUSD são convertidas de R$/MWh para R$/kWh. As datas de vigência ativa são verificadas utilizando o fuso horário de Brasília.
- `POST /distribuidoras/projecao` estima o consumo fornecido multiplicado por TE + TUSD + bandeira mensal. **Não é uma conta final:** impostos, iluminação pública e encargos de disponibilidade mínima específicos da ligação são excluídos.
- `GET /distribuidoras/bandeira/historico` disponibiliza bandeiras mensais (captura inicial de janeiro de 2015 a dezembro de 2026, atualizada pela fonte oficial).
- Dados oficiais: https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica e https://dadosabertos.aneel.gov.br/dataset/bandeiras-tarifarias/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42.
- A base tarifária da ANEEL não contém campo de UF. A API cruza o CNPJ com uma captura oficial dos dados comerciais INDGER de unidades consumidoras ativas por município IBGE (ver `data/distribuidoras-uf.json`). `estados` lista UFs observadas; `estado` é a única UF quando inequívoca, ou null. `referencia_estados` é a competência dos registros. O filtro por UF aceita cobertura em múltiplos estados. Esta é cobertura de atendimento observada, não o perímetro legal da concessão; CNPJs desconhecidos permanecem sem classificação geográfica. A captura deve ser atualizada separadamente quando a ANEEL publicar novos dados geográficos.

### Resiliência a indisponibilidades da ANEEL

O serviço inicializa a partir de uma captura verificada de tarifas de aplicação residenciais B1 da ANEEL (2026-12-31), quando disponível, e em seguida busca imediatamente os dados oficiais. Atualizações malsucedidas são repetidas após um minuto, enquanto as atualizações de rotina do cache residencial continuam a cada hora. Um cache tarifário é utilizável por no máximo sete dias corridos após a coleta e nunca além da vigência de cada tarifa. Respostas tarifárias incluem `X-Tariff-Source` e `X-Tariff-Data-Date`; dados indisponíveis retornam HTTP 503 com `Retry-After`, em vez de um HTTP 404 enganoso. A captura versionada deve ser atualizada a partir da base oficial ao menos semanalmente; ela não substitui os dados em tempo real.

### Bandeiras anunciadas oficialmente e ainda não incorporadas à base de dados

O anúncio da ANEEL de [23 de dezembro de 2026](https://www.gov.br/aneel/pt-br/assuntos/noticias/2026/ano-novo-comeca-com-bandeira-tarifaria-verde-em-janeiro) confirma bandeira verde para janeiro de 2027 (R$ 0/kWh). A contingência separada para a competência exata cobre esse mês caso esteja ausente da base de dados da ANEEL. A base oficial tem precedência, e o anúncio passa a integrar o endpoint histórico somente a partir da competência de vigência. Dezembro permanece como bandeira atual até janeiro começar no horário de Brasília; competências desconhecidas não são inferidas.

## Testes

### Barreira de qualidade para mantenedores

Com Node.js 22 e `npm ci --ignore-scripts`, execute `npm run verify` antes de cada etapa de desenvolvimento e PR. O comando falha diante de erros de sintaxe, testes de regressão/integração, inconsistências entre REST/MCP/OpenAPI/README, cobertura insuficiente ou vulnerabilidades conhecidas nas dependências (gravidade baixa ou superior). Os testes incluem falha/recuperação da atualização offline e 32 requisições locais limitadas, em quatro grupos de oito; o p95 é uma métrica de teste local, não um SLA de produção. Pisos de cobertura: 95% de linhas, 93% de ramificações e 90% de funções, com relatório LCOV em `coverage/lcov.info` e resultados TAP em `coverage/test-results.tap` (testes ignorados ou TODO reprovam a validação). Todos os módulos das camadas de execução devem constar no relatório; o ponto de entrada do servidor e o script Swagger de navegador têm verificações separadas de sintaxe/comportamento, não uma alegação de cobertura. Revise os trechos descobertos e a atualidade das fontes oficiais separadamente.

O workflow de regressão no GitHub Actions executa a mesma barreira de qualidade; CodeQL permanece em workflow de segurança separado. Após confirmar a correspondência dos commits da main e do Render live, execute `npm run verify:production` para as verificações públicas não destrutivas. A validação local não verifica por si só o CI, Render ou fontes ANEEL ao vivo. Consulte o checklist obrigatório de revisão, implantação e evidências em [AGENTS.md](AGENTS.md); interrompa o avanço em caso de falha ou verificação obrigatória pendente.


Após implantar um commit validado, execute `node scripts/smokePublicApi.js` no repositório para verificar exemplos e esquemas REST públicos, recursos do Swagger, validação e as nove ferramentas MCP de leitura. O script não atualiza o cache de produção. Pressupõe que os exemplos históricos de referência não tenham sido revisados.

Execute `npm ci` e `npm test` para testar agendamento, vigência tarifária, TE/TUSD, histórico de bandeiras e integração HTTP local, incluindo filtros tarifários avançados, separação de unidades, paginação, validação do CSV e disponibilidade do cache (não é necessário acesso às fontes externas).

## Implantação

URL de produção:

https://tarifas-energia-api.onrender.com

A disponibilidade pode variar conforme a hospedagem e os serviços de dados externos.

## Aplicações possíveis

- Monitoramento do consumo de energia.
- Ferramentas de estimativa de custos de energia elétrica.
- Integrações de automação residencial.
- Soluções IoT de monitoramento energético.
- Painéis de consumo residencial.
- Projetos de integração de dados públicos.

## Fonte de dados

Agência Nacional de Energia Elétrica — ANEEL.

https://www.gov.br/aneel/

As informações tarifárias e os custos estimados podem diferir das contas de energia elétrica reais. Os resultados devem ser tratados como estimativas.

## Competências de engenharia demonstradas

- Desenvolvimento backend.
- Projeto de APIs REST.
- Integração de dados externos.
- Processamento de dados CSV.
- Cache de dados.
- Projeto de endpoints de API.
- Desenvolvimento em JavaScript e Node.js.

## Licença

Este projeto é licenciado sob a licença MIT. Consulte o arquivo [LICENSE](LICENSE) para obter detalhes.

## Autor

**Marcelo Farias**

Desenvolvedor de software com foco em inteligência artificial aplicada, automação, integração de sistemas e engenharia de software.

- [LinkedIn](https://www.linkedin.com/in/mpfarias/)
- [GitHub](https://github.com/mpfarias)
- [Site profissional](https://www.marcelofarias.dev.br)
