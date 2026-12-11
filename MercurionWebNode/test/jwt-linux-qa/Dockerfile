ARG BASE_IMAGE=node:26.15.0-bookworm-slim@sha256:4a5807762790d6e489c993634938788d597859e636be4c5219f4f3690119ba2f
FROM ${BASE_IMAGE}
USER root
WORKDIR /usr/src/app
# The context contains allowlisted compiled JS, manifests and QA fixtures only.
COPY manifests/ ./
RUN cp package-lock.json /tmp/jwt-qa-lock.json \
    && npm install --ignore-scripts --no-audit --no-fund
COPY fixture/lock-check.cjs /tmp/lock-check.cjs
RUN node /tmp/lock-check.cjs
COPY contracts/ ./packages/
COPY runtime/ ./qa/runtime/
COPY fixture/ ./qa/
ENTRYPOINT ["node", "/usr/src/app/qa/verify.cjs"]
