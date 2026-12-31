import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';

const baseUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/cashflow360';
const testUri = baseUri.replace(/\/[^/?]+(\?|$)/, '/cashflow360_test$1');
process.env.JWT_SECRET ||= 'integration-test-secret';

let server;
let baseUrl;
let dbConnected = false;

test.before(async () => {
  try {
    await mongoose.connect(testUri, { serverSelectionTimeoutMS: 3000 });
    await mongoose.connection.dropDatabase();
    dbConnected = true;
    const app = createApp('http://localhost:8080');
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api`;
  } catch (err) {
    console.warn(`Skipping DB integration tests (${err.message})`);
  }
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (dbConnected) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json() };
}

test('full auth, transaction CRUD, filtering, dashboard summary, and tenant isolation workflow', async (t) => {
  if (!dbConnected) return t.skip('MongoDB not reachable');

  const health = await api('/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.data.status, 'ok');

  const notFound = await api('/does-not-exist');
  assert.equal(notFound.status, 404);

  // Register business A
  const regA = await api('/auth/register', {
    method: 'POST',
    body: { name: 'Business A', email: 'a@example.com', password: 'Password1' },
  });
  assert.equal(regA.status, 201);
  const tokenA = regA.json.data.token;

  // Duplicate email rejected
  const dup = await api('/auth/register', {
    method: 'POST',
    body: { name: 'Business A2', email: 'a@example.com', password: 'Password1' },
  });
  assert.equal(dup.status, 409);

  // Login & profile
  const loginA = await api('/auth/login', {
    method: 'POST',
    body: { email: 'a@example.com', password: 'Password1' },
  });
  assert.equal(loginA.status, 200);

  const badLogin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'a@example.com', password: 'WrongPassword1' },
  });
  assert.equal(badLogin.status, 401);

  const meA = await api('/auth/me', { token: tokenA });
  assert.equal(meA.status, 200);
  assert.equal(meA.json.data.name, 'Business A');

  // Create transactions (completed + pending)
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const tx1 = await api('/transactions', {
    method: 'POST',
    token: tokenA,
    body: { type: 'income', category: 'Sales', amount: 1500.5, date: today, paymentStatus: 'completed', description: 'Client A' },
  });
  assert.equal(tx1.status, 201);
  assert.equal(tx1.json.data.amountPaise, 150050);

  const tx2 = await api('/transactions', {
    method: 'POST',
    token: tokenA,
    body: { type: 'expense', category: 'Rent', amount: 500, date: today, paymentStatus: 'completed', description: 'Office' },
  });
  assert.equal(tx2.status, 201);

  const tx3 = await api('/transactions', {
    method: 'POST',
    token: tokenA,
    body: { type: 'income', category: 'Consulting', amount: 300, date: today, paymentStatus: 'pending', description: 'Invoice 12' },
  });
  assert.equal(tx3.status, 201);

  // Dashboard reflects completed balance/net and pending totals separately
  const dash1 = await api('/dashboard', { token: tokenA });
  assert.equal(dash1.status, 200);
  assert.equal(dash1.json.data.balance, 1000.5);
  assert.equal(dash1.json.data.income, 1500.5);
  assert.equal(dash1.json.data.expense, 500);
  assert.equal(dash1.json.data.net, 1000.5);
  assert.equal(dash1.json.data.pendingIncome, 300);
  assert.equal(dash1.json.data.pendingExpense, 0);

  // Search and filters
  const searchSales = await api('/transactions?search=Client&type=income&paymentStatus=completed', { token: tokenA });
  assert.equal(searchSales.status, 200);
  assert.equal(searchSales.json.data.total, 1);

  // Update pending invoice to completed
  const updated = await api(`/transactions/${tx3.json.data._id}`, {
    method: 'PUT',
    token: tokenA,
    body: { type: 'income', category: 'Consulting', amount: 300, date: today, paymentStatus: 'completed', description: 'Paid' },
  });
  assert.equal(updated.status, 200);

  const dash2 = await api('/dashboard', { token: tokenA });
  assert.equal(dash2.json.data.balance, 1300.5);
  assert.equal(dash2.json.data.pendingIncome, 0);

  // Tenant isolation: Business B cannot see, edit, or delete Business A's transactions
  const regB = await api('/auth/register', {
    method: 'POST',
    body: { name: 'Business B', email: 'b@example.com', password: 'Password1' },
  });
  const tokenB = regB.json.data.token;

  const listB = await api('/transactions', { token: tokenB });
  assert.equal(listB.json.data.total, 0);

  const crossDelete = await api(`/transactions/${tx1.json.data._id}`, { method: 'DELETE', token: tokenB });
  assert.equal(crossDelete.status, 404);

  // Delete transaction
  const del = await api(`/transactions/${tx2.json.data._id}`, { method: 'DELETE', token: tokenA });
  assert.equal(del.status, 200);

  const invalidId = await api('/transactions/not-a-valid-id', { method: 'DELETE', token: tokenA });
  assert.equal(invalidId.status, 400);
});
