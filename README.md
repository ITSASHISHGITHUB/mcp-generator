# API Discovery & MCP Generator

Give it an OpenAPI 3.0 / 3.1 or Swagger 2 spec (paste, upload, URL, or a bundled sample) and it generates a **ready-to-run TypeScript MCP server project**: tools with JSON-Schema input validation, auth wired to environment variables, error mapping, pagination hints, a spec-driven mock API and generated tests. A sandboxed **playground** then starts the generated server and calls its tools through a real MCP client.

Stack: NestJS 11 + `@apidevtools/swagger-parser` + official `@modelcontextprotocol/sdk` (backend); Next.js 16 / React 19 / MUI 9 / Tailwind 4 / Redux Toolkit (UI).

```mermaid
flowchart LR
  UI[Next.js UI] -->|JWT REST| API[NestJS API]
  API --> P[Spec loader<br/>parse - validate - normalize]
  P --> M[ApiModel<br/>operations - schemas - auth - pagination]
  M --> G[Codegen<br/>tools - runtime - mock API - tests]
  G --> Z[(Project files<br/>zip download)]
  G --> PG[Playground]
  PG -->|spawn, scrubbed env| MOCK[Generated mock API]
  PG -->|spawn| SRV[Generated MCP server]
  PG -->|MCP client, stdio| SRV
  SRV -->|HTTP + auth| MOCK
```

## How it works

- **Parsing.** `swagger-parser` validates and dereferences with `external: false`: external `$ref`s are ignored and never read or fetched. Swagger 2, OAS 3.0 and 3.1 are normalized into one `ApiModel` (parameters, request bodies incl. JSON / form-urlencoded, responses, security schemes, tags).
- **Tools.** Either one tool per operation, or tag-grouped tools (`{operation, arguments}` dispatch). Names come from `operationId` (or method + path), made unique. Input schemas merge path/query/header/body params with collision handling.
- **Auth.** `apiKey` (header/query/cookie), HTTP `bearer`, HTTP `basic`, OAuth2 **client-credentials** (token fetched and cached by the generated runtime). Secrets come only from env vars named in the generated `README`/manifest.
- **Pagination.** Detects offset, page and cursor styles and returns a `next` hint in the tool result.
- **Generated project.** `src/{manifest,types,runtime,index}.ts`, `mock/{server,run}.ts` (a mock API derived from the spec's examples/schemas, enforcing declared auth), `test/*.test.ts` (`node --test`), `package.json`, `tsconfig.json`. Runtime validates arguments with ajv and maps upstream errors to MCP `isError` results.
- **Playground.** Transpiles the generated project in a private temp dir, spawns the mock API and the generated server (scrubbed environment, 96 MB heap cap, idle reaper, session cap) and drives it over stdio. **This is process isolation, not a container: there is no network or filesystem jail.**
- **Safety.** URL fetch has an SSRF guard (blocks private/loopback/link-local addresses unless `ALLOW_PRIVATE_URLS=1`), size and time limits. RBAC: `viewer` is read-only, `developer`/`admin` can generate and run the playground.

Demo credentials (**demo only**, public): `admin / admin-demo`, `dev / dev-demo`, `viewer / viewer-demo`.

## Run locally

```bash
cd backend && npm ci && npm run build && PORT=8620 node dist/main.js
cd web && npm ci && NEXT_PUBLIC_API_URL=http://localhost:8620 npm run build && npm start   # :3620
# static snapshot instead (no backend): cd web && npm run build:static
```

## Tests - what was actually run

`cd backend && npm test` -> **24 unit (11 snapshots) + 6 e2e = 30 tests, all passing**:

- Parser/normalizer across Swagger 2 / OAS 3.0 / 3.1, auth detection, pagination detection, naming, invalid specs, external `$ref` ignored.
- **Generated projects are compiled with `tsc` and their own generated tests are executed** (`node --test`) for 4 projects (3 samples one-tool-per-operation, billing tag-grouped): 14, 16, 17 and 17 generated tests pass.
- REST e2e: RBAC (401/403), analyze/generate/download, SSRF rejection, playground session, and the conversion report below.
- Builds: static export (`NEXT_PUBLIC_STATIC=1`, also with base path + site URL) and server mode (`next build && next start` against the live API: all pages 200, CORS preflight OK, viewer 403, no-token 401, playground started for a generated project). **Not done:** no real-browser (Playwright) run - the sandbox could not download a browser.

## Measured numbers (`backend/bench/conversion-report.json`, `npm run report`)

3 bundled specs (35 operations: Swagger 2 with basic + apiKey-in-query and form bodies; OAS 3.0 apiKey; OAS 3.1 OAuth2 client-credentials + cursor pagination), converted in both layouts; then **every generated tool was called** through an MCP client against the generated mock:

| Result | Value |
|---|---|
| Operations converted | **35 / 35** |
| Tool calls succeeded | **70 / 70** (35 tools x 2 layouts) |
| Generated files per project | 12, ~1.4-1.5k LOC (incl. mock + tests) |
| Generation time | tens of ms per spec |
| Memory | API ~165 MB with one live sandbox session; ~270 MB incl. its two child processes |

Caveat: the mock API is generated from the same spec, so this shows the tools build valid requests and parse spec-shaped responses. It does not show behaviour against a real vendor API, and 35 operations across 3 hand-written specs is a small corpus.

## Deploy

**Backend on Render** (`render.yaml`): New > Blueprint. singapore, free (512 MB), root `backend`, Node 20, health `/health`, env `CORS_ORIGINS`, `JWT_SECRET` (generated), `PLAYGROUND_MAX_SESSIONS=2`. `typescript` is a runtime dependency (the playground transpiles generated code), so the build installs full dependencies. Free instances sleep when idle; the first request can take 30-60 s (UI shows "free-tier server waking up, retrying..." with exponential backoff). Disk is ephemeral.
**Web on Vercel**: Root Directory `web`; env `NEXT_PUBLIC_API_URL=https://<service>.onrender.com`, `NEXT_PUBLIC_SITE_URL=https://<app>.vercel.app`.
**Static fallback**: `.github/workflows/deploy.yml` -> GitHub Pages with `NEXT_PUBLIC_STATIC=1` + `NEXT_PUBLIC_BASE_PATH=/<repo>`. It shows the 3 samples as generated by the real backend (`backend/scripts/snapshot.js`): file browser, downloadable zips, and the playground replaying the real recorded call for every tool. Custom specs and live sandboxes are disabled.
`docker-compose.yml` is **wired but NOT executed** (no Docker here).

## Limitations / cut

- Process isolation only for the playground; do not expose it to untrusted users without a container/network jail.
- No multipart / file-upload operations (reported as `unsupported`, skipped with a reason); only OAuth2 client-credentials (no auth-code/implicit flows); no external `$ref`s; no callbacks/webhooks/XML bodies.
- Generated mock responses are schema/example-derived, so semantic behaviour (filtering, state) is minimal.
- Postgres is not used; spec/generation storage is SQLite.
