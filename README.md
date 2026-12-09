# Islands to Cedars

A JavaScript monolith that serves a Fastify REST API and server-rendered React pages from one Node.js process. See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full design.

## Run locally

Use Node.js 22.22.2+ on the 22.x line, 24.15.0+ on the 24.x line, or 26 and later.

```sh
npm ci
npm run dev
```

- Home at `http://127.0.0.1:3000/`
- Liveness endpoint at `http://127.0.0.1:3000/api/health`
- Swagger UI at `http://127.0.0.1:3000/docs`

Fastify serves the API, Swagger, and SSR on one port. In development Vite transforms React on demand and provides Fast Refresh. Node restarts the server when its modules change.

Copy `.env.example` to `.env` to override the host or port. Node loads the file at startup and `server/config/env.js` validates server settings. Vite does not load environment files or expose application environment variables to the browser. When adding a feature that requires secrets, validate those secrets in `server/config/env.js` before registering the feature.

For a production-style run, use `npm run build` and then `npm start`. The build generates browser assets in `dist/client` and an SSR entry point in `dist/server`.

Run `npm test` to rebuild and check Fastify routes, OpenAPI, SSR in both modes, and hydration of the production bundle.

## Initial scope

The home and about pages establish the shared React Router route table and hydration entry points. The starter runs without a database. The first domain feature can define the MikroORM entity mappings and initial migration alongside its REST endpoints. Authentication, product and dashboard workflows, and hosting verification remain open.
