import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  assertObjectId,
  assertStrong,
  readCredentials,
  readRegistration,
  readTransaction,
} from '../src/validators/index.js';
import { getTodayCutoffIST } from '../src/services/dashboardService.js';

test('readCredentials normalizes email and rejects invalid inputs', () => {
  const result = readCredentials({ email: '  Owner@Business.IN ', password: 'Secret123' });
  assert.deepEqual(result, { email: 'owner@business.in', password: 'Secret123' });

  assert.throws(() => readCredentials(undefined), { status: 400 });
  for (const badEmail of [
    'not-an-email',
    'jayant@gmail',
    'jayant@gmail.1',
    'jayant@gmail.c',
    'jayant@gmail..com',
    '.jayant@gmail.com',
    'jayant.@gmail.com',
    'jayant..mule@gmail.com',
    'jayant@-gmail.com',
    'jayant@gmail-.com',
    'a@@b.com',
  ]) {
    assert.throws(() => readCredentials({ email: badEmail, password: 'x' }), { status: 400 }, `Should reject ${badEmail}`);
  }
  assert.throws(() => readCredentials({ email: 'a@b.com', password: '' }), { status: 400 });
});

test('assertStrong enforces password complexity', () => {
  assert.doesNotThrow(() => assertStrong('StrongPass1'));
  assert.throws(() => assertStrong('weakpass'), { status: 400 });
  assert.throws(() => assertStrong('alllowercase1'), { status: 400 });
  assert.throws(() => assertStrong('NoNumbersHere'), { status: 400 });
});

test('readRegistration validates name and credentials', () => {
  const reg = readRegistration({
    name: '  jayant mule  ',
    email: 'jayantmule@example.com',
    password: 'Password1',
  });
  assert.equal(reg.name, 'jayant mule');
  assert.equal(reg.email, 'jayantmule@example.com');
  assert.throws(() => readRegistration({ name: 'A', email: 'a@b.com', password: 'Password1' }), { status: 400 });
});

test('readTransaction converts rupees to integer paise and validates fields', () => {
  const tx = readTransaction({
    type: 'income',
    category: '  Invoice #104  ',
    amount: '199.99',
    date: '2026-12-31',
    paymentStatus: 'pending',
    description: '  Client retainer  ',
  });
  assert.equal(tx.type, 'income');
  assert.equal(tx.category, 'Invoice #104');
  assert.equal(tx.amountPaise, 19999);
  assert.equal(tx.paymentStatus, 'pending');
  assert.equal(tx.description, 'Client retainer');
  assert.ok(tx.date instanceof Date);

  assert.throws(() => readTransaction({ type: 'transfer', category: 'Sales', amount: 10, date: '2026-12-31' }), { status: 400 });
  assert.throws(() => readTransaction({ type: 'income', category: ' ', amount: 10, date: '2026-12-31' }), { status: 400 });
  assert.throws(() => readTransaction({ type: 'income', category: 'Sales', amount: 0, date: '2026-12-31' }), { status: 400 });
  assert.throws(() => readTransaction({ type: 'income', category: 'Sales', amount: 0.001, date: '2026-12-31' }), { status: 400 });
  assert.throws(() => readTransaction({ type: 'income', category: 'Sales', amount: 10.125, date: '2026-12-31' }), { status: 400 });
  assert.throws(() => readTransaction({ type: 'income', category: 'Sales', amount: 10, date: 'bad-date' }), { status: 400 });
  assert.throws(
    () => readTransaction({ type: 'income', category: 'Sales', amount: 10, date: '2026-12-31', description: 'x'.repeat(201) }),
    { status: 400 }
  );
});

test('assertObjectId rejects malformed IDs', () => {
  const validId = new mongoose.Types.ObjectId().toString();
  assert.doesNotThrow(() => assertObjectId(validId));
  assert.throws(() => assertObjectId('not-an-id', 'transaction ID'), {
    status: 400,
    message: 'Invalid transaction ID',
  });
});

test('getTodayCutoffIST includes today transactions even in early IST morning (UTC previous day)', () => {
  // 2026-12-30T20:30:00Z is 2026-12-31 02:00:00 IST
  const earlyMorningIST = new Date('2026-12-30T20:30:00.000Z');
  const { todayIST, currentMonth, cutoffDate } = getTodayCutoffIST(earlyMorningIST);
  assert.equal(todayIST, '2026-12-31');
  assert.equal(currentMonth, '2026-12');
  assert.ok(new Date('2026-12-31T00:00:00.000Z') <= cutoffDate);
});
