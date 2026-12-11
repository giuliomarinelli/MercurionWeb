# Reusable Angular image targets: production, staging and test.

FROM node:22.24.0-alpine3.24 AS dependencies
WORKDIR /workspace
ARG BUILD_REVISION
ENV BUILD_REVISION=$BUILD_REVISION

RUN test "$(node --version)" = "v22.24.0" && test "$(npm --version)" = "10.9.9"

COPY package.json package-lock.json ./
COPY MercurionWebNg/package.json MercurionWebNg/package.json
COPY MercurionWebNode/package.json MercurionWebNode/package.json
COPY packages/rest-contracts/package.json packages/rest-contracts/package.json
COPY packages/socket-contracts/package.json packages/socket-contracts/package.json
COPY MercurionWebNg/patches ./MercurionWebNg/patches
RUN npm ci --ignore-scripts

FROM dependencies AS source
COPY scripts/build-identity.mjs scripts/build-identity.mjs
COPY scripts/npm-compat/patches scripts/npm-compat/patches
COPY packages/rest-contracts packages/rest-contracts
COPY packages/socket-contracts packages/socket-contracts
COPY MercurionWebNg ./MercurionWebNg
RUN npm run postinstall

FROM source AS build-production
WORKDIR /workspace/MercurionWebNg
RUN npm run build -- --configuration=production

FROM source AS build-staging
WORKDIR /workspace/MercurionWebNg
RUN npm run build -- --configuration=staging

FROM source AS build-test
WORKDIR /workspace/MercurionWebNg
RUN npm run build -- --configuration=testing

FROM nginx:1.30.8-alpine3.24@sha256:6437a63b5c529f0e06162b3f593c0154cff6fa2ea0f94fd7c27928cb399e022d AS runtime
RUN apk add --no-cache --upgrade zlib=1.4-r0 libxslt=1.1.43-r4
ARG BUILD_VERSION
ARG BUILD_REVISION
LABEL org.opencontainers.image.version=$BUILD_VERSION \
      org.opencontainers.image.revision=$BUILD_REVISION \
      org.opencontainers.image.source="https://github.com/giuliomarinelli/MercurionWeb"
WORKDIR /usr/share/nginx/html
RUN addgroup -S -g 10101 mercurion && \
  adduser -S -D -H -u 10101 -G mercurion mercurion && \
  rm -rf ./* && \
  mkdir -p /tmp/nginx && \
  chown 10101:10101 /tmp/nginx
COPY MercurionWebNg/nginx.runtime.conf /etc/nginx/nginx.conf
EXPOSE 3497
USER 10101:10101
CMD ["nginx", "-g", "daemon off;"]

FROM runtime AS staging
LABEL org.mercurion.environment="staging"
COPY --from=build-staging --chown=10101:10101 /workspace/MercurionWebNg/dist/mercurion-web-ng/browser/ ./
COPY MercurionWebNg/nginx.mercurion_web_ng.staging.conf /etc/nginx/conf.d/default.conf

FROM runtime AS test
LABEL org.mercurion.environment="test"
COPY --from=build-test --chown=10101:10101 /workspace/MercurionWebNg/dist/mercurion-web-ng/browser/ ./
COPY MercurionWebNg/nginx.mercurion_web_ng.testing.conf /etc/nginx/conf.d/default.conf

FROM runtime AS production
LABEL org.mercurion.environment="production"
COPY --from=build-production --chown=10101:10101 /workspace/MercurionWebNg/dist/mercurion-web-ng/browser/ ./
COPY MercurionWebNg/nginx.mercurion_web_ng.prod.conf /etc/nginx/conf.d/default.conf
