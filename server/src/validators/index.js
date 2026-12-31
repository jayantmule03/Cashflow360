import mongoose from 'mongoose';
import { fail } from '../utils/http.js';

const VALID_TYPES = ['income', 'expense'];
const VALID_STATUSES = ['completed', 'pending'];
const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

export function isValidEmail(raw) {
  if (typeof raw !== 'string') return false;
  const email = raw.trim();
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) return false;
  const [local] = email.split('@');
  if (!local || local.length > 64) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  return true;
}

export function readCredentials(body) {
  const { email, password } = body || {};
  if (!isValidEmail(email)) {
    throw fail(400, 'Enter a valid email address (e.g. name@example.com)');
  }
  if (typeof password !== 'string' || !password.length) {
    throw fail(400, 'Password is required');
  }
  return { email: email.toLowerCase().trim(), password };
}

export function assertStrong(password) {
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/.test(password)) {
    throw fail(400, 'Password needs 8+ characters with upper case, lower case and a number');
  }
}

export function readRegistration(body) {
  const { name } = body || {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
    throw fail(400, 'Name must be between 2 and 60 characters');
  }
  const { email, password } = readCredentials(body);
  assertStrong(password);
  return { name: name.trim(), email, password };
}

export function readTransaction(body) {
  const data = body || {};
  const { type, category, description, paymentStatus = 'completed' } = data;

  if (!VALID_TYPES.includes(type)) {
    throw fail(400, 'Transaction type must be income or expense');
  }
  if (typeof category !== 'string' || !category.trim() || category.trim().length > 60) {
    throw fail(400, 'Category is required (max 60 characters)');
  }
  if (!VALID_STATUSES.includes(paymentStatus)) {
    throw fail(400, 'Payment status must be completed or pending');
  }

  const amount = Number(data.amount);
  const amountPaise = Math.round(amount * 100);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e10 || amountPaise < 1) {
    throw fail(400, 'Amount must be greater than zero');
  }
  if (Math.abs(amount * 100 - amountPaise) > 1e-4) {
    throw fail(400, 'Amount can have at most 2 decimal places');
  }

  const date = new Date(data.date);
  if (!data.date || Number.isNaN(date.getTime())) {
    throw fail(400, 'Enter a valid date');
  }

  let cleanDescription;
  if (description !== undefined && description !== null) {
    if (typeof description !== 'string') {
      throw fail(400, 'Description must be text');
    }
    const trimmed = description.trim();
    if (trimmed.length > 200) {
      throw fail(400, 'Description must be 200 characters or fewer');
    }
    cleanDescription = trimmed;
  }

  return {
    type,
    category: category.trim(),
    description: cleanDescription ?? '',
    paymentStatus,
    date,
    amountPaise,
  };
}

export function assertObjectId(id, label = 'ID') {
  if (!mongoose.isValidObjectId(id)) {
    throw fail(400, `Invalid ${label}`);
  }
}
