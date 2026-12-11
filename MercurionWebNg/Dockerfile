# syntax=docker/dockerfile:1
# Reusable Angular image targets: production, staging and test.

FROM node:26.15.0-alpine3.24@sha256:5ad993aa6dbdfde1ee44f2e9d3cfba127e9985815965d4269b7ade77b54a8392 AS dependencies
WORKDIR /workspace
ARG BUILD_REVISION
ENV BUILD_REVISION=$BUILD_REVISION

RUN test "$(node --version)" = "v26.15.0" && test "$(npm --version)" = "11.21.3"

COPY package.json package-lock.json ./
COPY MercurionWebNg/package.json MercurionWebNg/package.json
COPY MercurionWebNode/package.json MercurionWebNode/package.json
COPY packages/rest-contracts/package.json packages/rest-contracts/package.json
COPY packages/socket-contracts/package.json packages/socket-contracts/package.json
COPY MercurionWebNg/patches ./MercurionWebNg/patches
RUN npm ci --ignore-scripts

FROM dependencies AS source
COPY scripts/build-identity.mjs scripts/build-identity.mjs
COPY scripts/prepare-angular-assets.mjs scripts/prepare-angular-assets.mjs
COPY packages/rest-contracts packages/rest-contracts
COPY packages/socket-contracts packages/socket-contracts
COPY MercurionWebNg ./MercurionWebNg
RUN npm run postinstall

FROM source AS build-production
WORKDIR /workspace/MercurionWebNg
RUN --mount=type=secret,id=primeui_license,env=PRIMEUI_LICENSE_KEY npm run build -- --configuration=production

FROM source AS build-staging
WORKDIR /workspace/MercurionWebNg
RUN --mount=type=secret,id=primeui_license,env=PRIMEUI_LICENSE_KEY npm run build -- --configuration=staging

FROM source AS build-test
WORKDIR /workspace/MercurionWebNg
RUN --mount=type=secret,id=primeui_license,env=PRIMEUI_LICENSE_KEY npm run build -- --configuration=testing

FROM nginx:1.30.9-alpine3.24@sha256:f4d899d80aace5e118306956588eb256be0a1bcac97058d98e4788cd1c9082d5 AS runtime
RUN apk add --no-cache --upgrade zlib=1.4-r0 libxslt=1.1.43-r4 \
    busybox=1.37.0-r32 busybox-binsh=1.37.0-r32 ssl_client=1.37.0-r32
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
