# Full-Stack Solution Architecture

## 1. Overview

A lightweight JavaScript full-stack monolith using Fastify, React server-side rendering (SSR), React Router v7 in Data Mode, REST APIs, MikroORM and MariaDB. The application uses one package.json and one Node.js process per deployment. No TypeScript, Next.js or NestJS is required.

## 2. Complete solution structure

```text
Solution/
├── server/
│   ├── controllers/
│   ├── routes/
│   ├── schemas/
│   ├── services/
│   ├── entities/
│   ├── repositories/
│   ├── mappings/
│   ├── plugins/
│   │   ├── database.plugin.js
│   │   ├── auth.plugin.js
│   │   ├── swagger.plugin.js
│   │   └── ssr.plugin.js
│   ├── hooks/
│   ├── database/
│   │   ├── migrations/
│   │   └── seeders/
│   ├── config/
│   ├── errors/
│   ├── utils/
│   ├── app.js
│   └── index.js
├── client/
│   ├── pages/
│   │   ├── home/index.jsx
│   │   ├── about/index.jsx
│   │   ├── products/
│   │   │   ├── index.jsx
│   │   │   └── details.jsx
│   │   ├── auth/
│   │   │   ├── login.jsx
│   │   │   └── register.jsx
│   │   ├── dashboard/
│   │   │   ├── index.jsx
│   │   │   └── products.jsx
│   │   └── errors/not-found.jsx
│   ├── components/
│   ├── layouts/
│   ├── hooks/
│   ├── api/
│   ├── providers/
│   ├── styles/
│   ├── routes.jsx
│   ├── entry-client.jsx
│   └── entry-server.jsx
├── shared/
│   ├── constants/
│   └── utils/
├── public/
│   ├── images/
│   ├── fonts/
│   ├── favicon.ico
│   └── robots.txt
├── tests/
│   ├── unit/
│   │   ├── entities/
│   │   ├── services/
│   │   └── utils/
│   ├── integration/
│   │   ├── api/
│   │   ├── repositories/
│   │   └── ssr/
│   ├── frontend/
│   │   ├── components/
│   │   ├── pages/
│   │   └── hooks/
│   ├── e2e/
│   └── setup/
├── dist/                    # Generated build output
│   ├── client/
│   └── server/
├── .env                     # Local secrets; never commit
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── vite.config.js
├── vitest.config.js
├── mikro-orm.config.js
├── index.html
└── README.md
```

## 3. Backend responsibilities

| Directory | Responsibility |
|---|---|
| controllers | HTTP request handling and response status codes |
| routes | REST endpoint registration and route hooks |
| schemas | Fastify request and response JSON schemas |
| services | Business use cases and transaction boundaries |
| entities | Domain state and business invariants |
| repositories | Optional custom persistence queries |
| mappings | MikroORM EntitySchema database metadata |
| plugins | Database, authentication, Swagger and SSR integration |
| hooks | Authentication, authorization and request lifecycle logic |
| database | Migrations and seeders |
| config | Environment configuration |
| errors | Domain errors and HTTP error translation |
| utils | Reusable server helpers |
| app.js | Construct and configure Fastify without listening |
| index.js | Start the HTTP server |

Request validation belongs to Fastify schemas. Business invariants belong to domain entities and services. Database mapping belongs to MikroORM. These are separate responsibilities; DTO classes, AutoMapper and custom Unit of Work implementations are not required. Use a request-scoped EntityManager and explicit response schemas to prevent accidental disclosure of sensitive fields.

## 4. Frontend responsibilities

| Directory or file | Responsibility |
|---|---|
| pages | Page-level React components |
| components | Reusable UI components |
| layouts | Shared public, authentication and dashboard layouts |
| hooks | Reusable React hooks |
| api | REST API client functions |
| providers | Query and application context providers |
| styles | CSS and design assets |
| routes.jsx | Shared explicit route configuration |
| entry-client.jsx | Browser hydration and client routing |
| entry-server.jsx | Server rendering and initial data preparation |

React Router v7 Data Mode supports page-based organization and manual SSR. The server uses createStaticHandler, createStaticRouter and StaticRouterProvider; the browser uses createBrowserRouter and RouterProvider. File-based routing is optional and not required.

## 5. System architecture (PlantUML)

```plantuml
@startuml
title Full-Stack Application Architecture
skinparam shadowing false
skinparam componentStyle rectangle
actor User
component "Browser: React + TanStack Query" as Browser
cloud "Spaceship Hosting" {
  node "Single Node.js Process" {
    component "Fastify" as Fastify
    component "React SSR / React Router v7" as SSR
    component "Static Assets" as Static
    package "REST API" {
      component Routes
      component "Request Schemas" as Schemas
      component "Auth Hooks" as Auth
      component Controllers
      component "Swagger / OpenAPI" as Swagger
    }
    package "Business Logic" {
      component Services
      component "Domain Entities" as Entities
    }
    package "Persistence" {
      component Repositories
      component MikroORM as ORM
      component "Entity Mappings" as Mappings
    }
  }
  database MariaDB as DB
}
User --> Browser
Browser --> Fastify : HTTPS
Fastify --> SSR : Page requests
Fastify --> Static : JS / CSS / images
Fastify --> Routes : REST requests
Routes ..> Schemas : Validation
Routes ..> Auth : Authentication / authorization
Routes --> Controllers
Swagger ..> Routes : Documentation
Controllers --> Services
SSR --> Services : Initial data
Services --> Entities
Services --> Repositories
Repositories --> ORM
ORM ..> Mappings
ORM --> DB
@enduml
```

## 6. Request lifecycle

- Initial page: Fastify loads route data, renders React HTML and returns SEO metadata with safely serialized hydration state.
- Browser: React hydrates the HTML and handles subsequent navigation.
- Dynamic data: TanStack Query calls independent REST endpoints, with cache invalidation and optional polling. No SignalR or WebSockets are required.
- REST API: route hooks and schema validation run before the controller; services enforce business rules and use MikroORM to persist changes.
- SSR can call server-side services directly rather than making HTTP requests to itself. Server-only imports must remain outside the browser bundle.

## 7. Technology stack

| Layer | Technology |
|---|---|
| Language | JavaScript ES Modules / JSX |
| HTTP server | Fastify |
| UI | React 19 |
| Routing | React Router v7 (react-router-dom), Data Mode |
| SSR | React DOM Server |
| Data fetching | TanStack Query |
| Validation | JSON Schema / AJV |
| Authentication | JWT / cookies |
| API documentation | Swagger / OpenAPI |
| ORM | MikroORM with EntitySchema |
| Database | MariaDB |
| Build | Vite |
| Unit tests | Vitest |
| API integration tests | Fastify inject() |
| Component tests | React Testing Library |
| Browser E2E | Playwright (optional) |
| Hosting | Spaceship Pro |

## 8. Dependency installation

Run all commands from the solution root.

```bash
npm init -y
npm pkg set type=module
npm install fastify @fastify/static @fastify/jwt @fastify/cookie @fastify/swagger @fastify/swagger-ui @mikro-orm/core @mikro-orm/mariadb @mikro-orm/migrations
npm install react react-dom react-router-dom @tanstack/react-query
npm install -D vite @vitejs/plugin-react @mikro-orm/cli
npm install -D vitest @vitest/coverage-v8 @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
# Optional browser tests
npm install -D @playwright/test
```

Keep MikroORM packages on compatible matching versions and verify all dependencies against the hosting Node.js version.

## 9. Testing strategy

| Test type | Scope |
|---|---|
| Unit | Domain entities, services with mocked dependencies, utilities |
| API integration | Validation, authentication, authorization, REST responses using Fastify inject() |
| Database integration | Repositories, mappings, transactions against a separate MariaDB test database |
| SSR integration | Rendered content, metadata, HTTP status codes and initial data |
| Frontend | Components, pages and hooks |
| E2E | Browser navigation, hydration, login and critical workflows |

```bash
npx vitest run
npx vitest run --coverage
```

## 10. Deployment and constraints

Build the browser and SSR bundles locally or in CI, run tests, and deploy production artifacts and dependencies. Fastify serves both bundles and REST APIs. Configure production secrets separately, use a bounded database connection pool, and run migrations deliberately.

The design targets the reported 1 GB RAM allowance. Actual memory consumption, Node.js startup configuration, hosting proxy behavior and support for persistent application processes must be verified before deployment. Manual SSR integration, asset manifests, secure hydration, SEO metadata and error/status handling remain implementation work. The structure is a proposed architecture, not a completed or benchmarked application.

## 11. Release 0.2 architecture revision

New identity code follows DDD: `server/domain` (framework-independent entities and values), `server/application` (use cases), `server/infrastructure/persistence` (EntitySchema mappings, repositories, migrations and seeders). Existing `server/routes` and plugins remain in place until presentation refactoring is necessary. Manual constructor injection, no CQRS or DI container. Association mutations and resource-level authorization will be coordinated by application services. One process and database. See RELEASE-0.2.md for limitations and commands.
