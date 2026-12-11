# MercurionWebNg

The supported browser client is an Angular 22.3 application. It renders the Mercurion SPA,
uses Apollo Angular for GraphQL, Socket.IO for realtime events, and the shared REST/Socket
contract packages. Its development server listens on `3498`; browser validation goes through
the repository nginx edge at `http://localhost:8888`.

## Commands

Run from this directory unless a root command is shown:

```bash
npm run start:dev
npm run build
npm run test:ci
npm run lint
npm run typecheck
npm run graphql:generate
npm run graphql:check
npm run chemistry:check-lazy
npm run bundle:check
```

The root equivalents are `npm run ci:lint:angular`, `npm run ci:typecheck:angular`,
`npm run ci:test:angular` and `npm run ci:build:angular`. `test:ci` runs Karma without a
watcher. Build output is under `dist`; generated GraphQL artifacts are under `src/generated`
and must be refreshed through the generator rather than edited by hand.

## Runtime and transport

`src/app/app.config.ts` configures Apollo to call `/api/graphql` and adds the current REST
contract-major header. nginx sends `/api/*` and `/socket.io/*` to Nest, so direct access to
`http://localhost:3498` is not equivalent to the supported runtime. The UI also consumes
assets and lazy chunks from the Angular dev server through nginx.

API URLs use the same origin. Server credentials and backend configuration belong to
`MercurionWebNode/env/.env.development`.

## PrimeUI license

Obtain the key for the application from the owner's PrimeUI account. Provide it in the
environment variable `PRIMEUI_LICENSE_KEY` of the process that runs the Angular build
or development server. The SPA and UI catalog pass the value to `providePrimeNG` at
startup. With no key, both still render and PrimeNG displays its license notice.
The owner manages eligibility, renewal and which deployments receive the key.
[PrimeNG configuration](https://primeng.dev/configuration#license) ·
[PrimeUI license setup](https://blog.primeui.dev/blog/setting-up-a-primeui-license-key/)

For local development, store `PRIMEUI_LICENSE_KEY` in the git-ignored
`MercurionWebNg/.env.local` file, using one `NAME=value` assignment per line.
The Angular launcher reads this variable for builds, the development server and the
catalog. An environment variable supplied by the IDE or shell takes precedence.
Restart the development server after changing the key. GitHub Actions passes the optional
secret `PRIMEUI_LICENSE_KEY` to the catalog screenshot step and the Angular staging
image exported for preview delivery. Pushes, manual runs and trusted pull requests
from this repository can use it. To build a licensed
release elsewhere, expose the same variable to the step running `npm run build`.
Supply it only for the application
domains and environments covered by the owner's license. The value becomes visible
in the shipped JavaScript because PrimeNG validates it in the browser. Keep it out
of source control, build logs, release metadata and separately published artifacts.

For the Angular container images, add `--secret id=primeui_license,env=PRIMEUI_LICENSE_KEY`
to the existing Angular `docker build` or `docker buildx build` command with the
variable already set on the build host. This also applies to the `web-ng` staging
build in the [preview artifact runbook](../docs/infrastructure/local-vm/ARTIFACT-REPRODUCTION.md).
For the preview Compose build, keep the following override in a private file and add
it as an additional `-f` argument after `docker_sl/releases/preview/docker-compose.yml`.
For production use `mercurion_web_ng_prod` and `docker_sl/releases/prod/docker-compose.yml`.

```yaml
services:
  mercurion_web_ng_preview:
    build:
      secrets: [primeui_license]
secrets:
  primeui_license:
    environment: PRIMEUI_LICENSE_KEY
```

When rotating the key, rebuild the Angular compilation stage
with `--no-cache-filter build-production`, `build-staging` or `build-test`, according
to the target. For Compose use `docker compose build --no-cache <angular-service>`.
BuildKit excludes secret contents from its cache key.
[Docker build secrets](https://docs.docker.com/build/building/secrets/) ·
[Docker cache invalidation](https://docs.docker.com/build/cache/invalidation/#build-secrets)

The SPA loads Aura when opening Help. The catalog loads it at startup. Both use the
Aura compatibility preset and the existing `.dark` selector to retain the spacing
and geometry used before the Angular 22 upgrade. PrimeUI publishes compatibility
presets through June 2027. [PrimeNG theme sizes](https://primeng.dev/theming#base-font-size)

## Generated and checked artifacts

Use `graphql:generate` when GraphQL documents or the server schema changes. Use `graphql:check`
to validate the catalog, documents and code generation without changing tracked artifacts.
`bundle:check` and `chemistry:check-lazy` protect the production bundle and RDKit lazy loading.
The complete client checks are registered in the root `ci:check`.
