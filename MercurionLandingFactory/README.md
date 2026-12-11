# MercurionLandingFactory

MercurionLandingFactory is a standalone Angular 22 SSR/static project. It produces the
landing and error-page assets consumed by the nginx container; it is not the Angular SPA in
`MercurionWebNg` and is not a root workspace member.

## Commands

Use the Node.js version declared in this project's `engines` and npm 11.21.3. npm 11.6.2
can drop the WebAssembly parser's peer dependencies when it rewrites this lockfile.
Run the following commands from this directory.

```bash
npm install
npm run start
npm run build
npm run watch
npm run test
npm run test:ssr
npm run serve:ssr:MercurionLandingFactory
```

During `npm run build`, the `prebuild` script (`node _.js`) generates
`prerender-routes.txt` from the error codes in `src/app/data/http-error-pages.json`.
Angular prerenders the routes in that file and writes the browser and server bundles under
`dist/MercurionLandingFactory`. The static root entry in `public/index.html` redirects to
`/404` when the browser directory is served on its own. The final `node __.mjs` step adjusts relative asset URLs
in the rendered HTML for the nginx edge error pages.

`npm run test:ssr` builds and checks the generated server on loopback. It accepts
`localhost` and `127.0.0.1` by default. Set Angular's `NG_ALLOWED_HOSTS` to a
comma-separated list when serving additional hostnames. On this server, `/404` and
unknown single-segment codes return the Italian 404 page with HTTP 200. Unmatched
multi-segment URLs return HTTP 404. The nginx edge serves the static error page with
the status of the original request.

This project has no API credentials; server configuration for MercurionWeb remains owned by
`MercurionWebNode`.
