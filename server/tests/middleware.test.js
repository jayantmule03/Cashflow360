import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { requireAuth } from '../src/middleware/authMiddleware.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('requireAuth rejects missing or invalid tokens and accepts valid HS256 JWTs', () => {
  process.env.JWT_SECRET = 'test-secret-key';

  let nextErr = null;
  requireAuth({ headers: {} }, {}, (err) => { nextErr = err; });
  assert.equal(nextErr?.status, 401);

  nextErr = null;
  requireAuth({ headers: { authorization: 'Basic abc' } }, {}, (err) => { nextErr = err; });
  assert.equal(nextErr?.status, 401);

  const token = jwt.sign({ id: 'u1', businessId: 'b1', role: 'owner' }, process.env.JWT_SECRET);
  const req = { headers: { authorization: `Bearer ${token}` } };
  nextErr = 'unset';
  requireAuth(req, {}, (err) => { nextErr = err; });
  assert.equal(nextErr, undefined);
  assert.equal(req.user.businessId, 'b1');
});

test('errorHandler maps known errors to safe HTTP status codes and messages', () => {
  const resBadJson = mockRes();
  errorHandler({ type: 'entity.parse.failed', message: 'Unexpected token' }, {}, resBadJson, () => {});
  assert.equal(resBadJson.statusCode, 400);
  assert.equal(resBadJson.body.message, 'Invalid JSON payload');

  const resDup = mockRes();
  errorHandler({ code: 11000, message: 'E11000' }, {}, resDup, () => {});
  assert.equal(resDup.statusCode, 409);
  assert.equal(resDup.body.message, 'Email is already registered');

  const res500 = mockRes();
  const origError = console.error;
  console.error = () => {};
  errorHandler(new Error('DB internals'), {}, res500, () => {});
  console.error = origError;
  assert.equal(res500.statusCode, 500);
  assert.equal(res500.body.message, 'Something went wrong');
});
