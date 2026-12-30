# Scoped API security review / Revisão de segurança da API

Reviewed on 2026-12-30 against the [OWASP API Security Top 10 (2023)](https://owasp.org/API-Security/editions/2023/en/0x11-t10/). Scope: this public read-only API, REST/MCP handlers, data ingestion, dependency and workflow review, and local regression/adversarial tests. This is not an independent penetration test or certification.

| OWASP risk | Evidence and limitations |
|---|---|
| API1 Object-level authorization | Public CNPJ/municipality/tariff records only; no private per-user objects. Request IDs are correlation identifiers, not credentials. |
| API2 Authentication | Public API intentionally has no user accounts or tokens; service and GitHub administrator authentication are outside application scope. |
| API3 Object-property authorization | Explicit output mappings for tariff records; strict body checks on advanced simulations; no mass-assignment or persistent writes in public handlers. Legacy query compatibility retained. |
| API4 Resource consumption | Separate constant-memory budgets, bounded body/URL/page sizes, 10 s header and 30 s request receive deadlines, bounded upstream download; aggregate 429 counts. No distributed or individualized quota, no production stress test. |
| API5 Function-level authorization | Legacy cache-refresh trigger returns 410; MCP tools are read-only; dormant dynamic CSV controller removed. No public administration operation. |
| API6 Sensitive business flows | No purchases, bookings, accounts or mutations; costly public calculations remain subject to shared capacity budgets. |
| API7 SSRF | Official source URLs and resource IDs fixed; redirects disabled; no public caller-supplied download destination. Source metadata does not initiate downloads. |
| API8 Misconfiguration | CSP, anti-framing, nosniff, REST CORS without credentials, MCP origin restriction, generic HTTP error responses, REST POST no-store, strict body limits. Platform edge configuration not independently audited. |
| API9 Inventory | OpenAPI documents 28 REST operations; nine MCP tools separately documented; route retirement covered by tests. |
| API10 Unsafe external API consumption | Datastore: maximum 8 MiB per response, 32 MiB aggregate records, 20,000 records, full pages of at most 1,000, ordered unique numeric IDs, 180 s total deadline, 30 s per-request timeout. CSV: existing 160 MiB streamed limit, strict schema/row validation and atomic replacement. Malformed refreshes do not replace valid snapshots. |

## Validation / Validação

Run `npm ci --ignore-scripts`, `npm test`, and `npm audit`. Local adversarial cases cover malformed query/body, prototype-pollution-shaped keys, duplicate parameters, source destination rejection, malformed paginator responses, slow uploads, and budget exhaustion/recovery. GitHub Actions contains dependency checks and CodeQL JavaScript/TypeScript analysis; check the actual workflow results, not merely the workflow file. Production smoke checks use ordinary non-destructive requests only.

REST POST responses use `Cache-Control: no-store`. Node may issue a transport-level 408 before application middleware; its body is not guaranteed to be JSON. Every minute, only if any request was rejected by a capacity budget, the process logs an aggregate `api_capacity_rejections` event with separate REST and MCP counts. No IP, URL, payload or credentials are collected by this application counter. This is not a full intrusion detection system; platform log behavior is separate.

**Outstanding:** independently confirm a trusted client-IP mechanism through Render's proxy chain before implementing any per-client rate limit; review observed production capacity and 429 trends; independent restricted penetration testing and representative isolated load tests. No guarantee against DDoS or all vulnerabilities. Public access and existing successful payloads remain unchanged.
