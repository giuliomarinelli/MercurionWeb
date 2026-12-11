#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { angularInterceptors, buildInventory, validateCompatibility } from './check-rest-compatibility.mjs';
import { normalizeSourceText } from './rest-route-extraction.mjs';

const windowsSourceText = "{\r\n  'X-Test': token\r\n}";
const linuxSourceText = "{\n  'X-Test': token\n}";
if (normalizeSourceText(windowsSourceText) !== normalizeSourceText(linuxSourceText)) {
    throw new Error('source-text normalization differs between CRLF and LF');
}
console.log('determinism check passed: CRLF and LF source text normalize identically');

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'mercurion-rest-interceptors-'));
try {
    const configPath = path.join(fixture, 'app.config.ts');
    const servicePath = path.join(fixture, 'network-service.ts');
    const features = 'withXhr(), withInterceptors([network]), fromDi()';
    const provider = '{ multi: true, useClass: AuthInterceptor, provide: HTTP_INTERCEPTORS }';
    const headersOnly = 'request.clone({ setHeaders: { authorization: "test" } })';
    function inspect(httpFeatures = features, interceptedRequest = headersOnly, diProvider = provider) {
        fs.writeFileSync(servicePath, `
            import { HttpRequest as AngularRequest } from '@angular/common/http';
            export const preserveNetwork = (request, next) => next(${interceptedRequest});
        `);
        fs.writeFileSync(configPath, `
            import { provideHttpClient as client, withInterceptorsFromDi as fromDi,
                HTTP_INTERCEPTORS, withInterceptors, withXhr } from '@angular/common/http';
            import { preserveNetwork as network } from './network-service';
            class AuthInterceptor {}
            class UnusedInterceptor {}
            const unused = [client(fromDi()), { provide: HTTP_INTERCEPTORS, useClass: UnusedInterceptor, multi: true }];
            const lookalike = () => fromDi();
            export const appConfig = { providers: [client(${httpFeatures}), ${diProvider}] };
        `);
        return angularInterceptors(ts.createProgram([configPath, servicePath], { noLib: true }), configPath);
    }
    assert.deepEqual(inspect(), ['AuthInterceptor', 'preserveNetwork']);
    assert.deepEqual(inspect('fromDi(), withInterceptors([network])'), ['AuthInterceptor', 'preserveNetwork']);
    assert.deepEqual(inspect(features, headersOnly, ''), ['preserveNetwork']);
    assert.throws(() => inspect('withXhr()'), /Cannot verify Angular HttpClient/);
    assert.throws(() => inspect('lookalike()'), /Cannot verify Angular HttpClient/);
    assert.throws(() => inspect(features, headersOnly, provider.replace('true', 'false')), /multi: true/);
    assert.throws(() => inspect('fromDi(), withInterceptors([unknownFn])'), /Cannot resolve registered Angular interceptor/);
    assert.throws(() => inspect(features, 'request.clone({ url: "/changed" })'), /network-service\.ts:\d+ url/);
    assert.throws(() => inspect(features, 'request.clone({ ...options })'), /unresolved clone option/);
    assert.throws(() => inspect(features, 'new AngularRequest("GET", "/changed")'), /new HttpRequest/);
    console.log('Angular HTTP registration checks passed for DI, functional interceptors and path mutations');
} finally {
    fs.rmSync(fixture, { recursive: true, force: true });
}

const baseline = buildInventory();
validateCompatibility(baseline);
if (!baseline.entries.some(entry => entry.consumer.class === 'PcpApiService'
    && entry.consumer.method === 'getIupacNameFromSmiles')) {
    throw new Error('REST inventory omitted the standalone PCP client outside the Angular entry-point import graph');
}
for (const [method, path] of [
    ['recover', '/api/notifications/recovery'],
    ['get', '/api/notifications/:notificationId'],
    ['setRead', '/api/notifications/:notificationId/read'],
    ['dismiss', '/api/notifications/:notificationId'],
]) {
    const entry = baseline.entries.find(candidate => candidate.consumer.class === 'NotificationApiService'
        && candidate.consumer.method === method);
    if (!entry || entry.consumer.path !== path || entry.server?.handler !== method) {
        throw new Error(`Notification ${method} did not match its exact static or URI-encoded parameter route`);
    }
}
if (baseline.schemaVersion !== 4) {
    throw new Error(`expected line-independent schemaVersion 4, found ${baseline.schemaVersion}`);
}
if (baseline.entries.some((entry) => Object.hasOwn(entry.consumer, 'line') || Object.hasOwn(entry.server ?? {}, 'line'))) {
    throw new Error('REST compatibility inventory must not persist source line numbers');
}
const cases = [
    {
        name: 'wrong verb',
        select: (entry) => Boolean(entry.server),
        mutate: (entry) => { entry.consumer.verb = entry.consumer.verb === 'GET' ? 'POST' : 'GET'; },
    },
    {
        name: 'wrong path',
        select: (entry) => Boolean(entry.server),
        mutate: (entry) => { entry.consumer.path = `${entry.consumer.path}/wrong`; },
    },
    {
        name: 'wrong query parameter',
        select: (entry) => entry.consumer.queryParameters.length > 0,
        mutate: (entry) => {
            entry.consumer.queryParameters = [{
                name: 'wrong_query',
                wireType: 'string',
                sourceTypes: ['string'],
                optional: false,
            }];
        },
    },
    {
        name: 'incompatible request body',
        select: (entry) => entry.consumer.body.contract.applicable,
        mutate: (entry) => {
            entry.consumer.body.type = 'IncompatibleBodyDTO';
            entry.consumer.body.contract.canonicalNames = ['IncompatibleBodyDTO'];
            entry.consumer.body.contract.shapeHash = 'incompatible-request-shape';
        },
    },
    {
        name: 'wrong success status',
        select: (entry) => Number.isInteger(entry.server?.successStatus),
        mutate: (entry) => { entry.server.successStatus = entry.server.successStatus === 200 ? 201 : 200; },
    },
    {
        name: 'incompatible response shape',
        select: (entry) => entry.consumer.response.contract.applicable,
        mutate: (entry) => {
            entry.consumer.response.type = 'IncompatibleResponseDTO';
            entry.consumer.response.contract.canonicalNames = ['IncompatibleResponseDTO'];
            entry.consumer.response.contract.shapeHash = 'incompatible-response-shape';
        },
    },
];

for (const { name, select, mutate } of cases) {
    const mutation = structuredClone(baseline);
    const entry = mutation.entries.find(select);
    if (!entry) throw new Error(`${name}: no applicable entry available for mutation`);
    mutate(entry);
    let rejected = false;
    try {
        validateCompatibility(mutation, baseline);
    } catch (error) {
        rejected = String(error).includes(entry.id) && String(error).includes(entry.server.handler);
    }
    if (!rejected) throw new Error(`${name}: validator accepted mutation or omitted consumer/server diagnostics`);
    console.log(`negative check passed: ${name}`);
}
