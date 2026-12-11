import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_JSON_BODY_BYTES, withJsonBody } from './http';

test('malformed JSON receives a 400 response', async () => {
  const request = new Request('http://localhost/api/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{invalid',
  });

  const response = await withJsonBody(request, async (body: unknown) => Response.json(body));

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'Invalid JSON body.' });
});

test('oversized JSON is rejected before the route handler runs', async () => {
  let handlerCalled = false;
  const request = new Request('http://localhost/api/test', {
    method: 'POST',
    body: JSON.stringify({ text: 'payload exceeds limit' }),
  });

  const response = await withJsonBody(
    request,
    async (body: unknown) => {
      handlerCalled = true;
      return Response.json(body);
    },
    8
  );

  assert.equal(response.status, 413);
  assert.equal(handlerCalled, false);
  assert.deepEqual(await response.json(), { error: 'Request body too large.' });
});

test('the default request limit matches the Express 25 MB limit', async () => {
  let handlerCalled = false;
  const request = new Request('http://localhost/api/import/transcribe', {
    method: 'POST',
    headers: { 'Content-Length': String(MAX_JSON_BODY_BYTES + 1) },
    body: '{}',
  });

  const response = await withJsonBody(request, async () => {
    handlerCalled = true;
    return Response.json({ ok: true });
  });

  assert.equal(MAX_JSON_BODY_BYTES, 25 * 1000 * 1000);
  assert.equal(response.status, 413);
  assert.equal(handlerCalled, false);
});