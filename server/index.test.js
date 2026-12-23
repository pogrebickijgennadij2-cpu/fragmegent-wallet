import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { createApiServer } from './index.js';

let server;
let baseUrl;

before(async () => {
  server = createApiServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await request('/api/reset', { method: 'POST' });
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  });
});

async function request(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { response, payload: await response.json() };
}

test('starts with an explicitly sandboxed test balance', async () => {
  const { response, payload } = await request('/api/wallet');

  assert.equal(response.status, 200);
  assert.equal(payload.wallet.mode, 'sandbox');
  assert.equal(payload.wallet.currency, 'TEST-USDT');
  assert.equal(payload.wallet.balance, 1000);
});

test('test deposits update the balance and transaction history', async () => {
  const { response, payload } = await request('/api/deposits', {
    method: 'POST',
    body: { amount: 25.5 },
  });

  assert.equal(response.status, 201);
  assert.equal(payload.wallet.balance, 1025.5);
  assert.equal(payload.wallet.transactions[0].amount, 25.5);
  assert.match(payload.message, /Реальные деньги не перемещались/);
});

test('test transfers debit the sender and create a ledger entry', async () => {
  const { response, payload } = await request('/api/transfers', {
    method: 'POST',
    body: { amount: 40, recipientId: 'test-alex' },
  });

  assert.equal(response.status, 201);
  assert.equal(payload.wallet.balance, 960);
  assert.equal(payload.wallet.transactions[0].direction, 'out');
  assert.match(payload.wallet.transactions[0].description, /тестовый аккаунт/);
});

test('rejects invalid amounts, unknown recipients, and overspending', async () => {
  const invalidAmount = await request('/api/deposits', {
    method: 'POST',
    body: { amount: 0 },
  });
  const invalidRecipient = await request('/api/transfers', {
    method: 'POST',
    body: { amount: 1, recipientId: 'unknown' },
  });
  const overspend = await request('/api/transfers', {
    method: 'POST',
    body: { amount: 1000.01, recipientId: 'test-alex' },
  });

  assert.equal(invalidAmount.response.status, 400);
  assert.equal(invalidRecipient.response.status, 400);
  assert.equal(overspend.response.status, 409);

  const { payload } = await request('/api/wallet');
  assert.equal(payload.wallet.balance, 1000);
  assert.equal(payload.wallet.transactions.length, 0);
});

test('reset restores the isolated in-memory sandbox state', async () => {
  await request('/api/deposits', { method: 'POST', body: { amount: 10 } });
  const { response, payload } = await request('/api/reset', { method: 'POST' });

  assert.equal(response.status, 200);
  assert.equal(payload.wallet.balance, 1000);
  assert.equal(payload.wallet.transactions.length, 0);
});
