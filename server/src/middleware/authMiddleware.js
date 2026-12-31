import jwt from 'jsonwebtoken';
import { fail } from '../utils/http.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return next(fail(401, 'Please sign in again'));
  }
  const token = header.slice(7).trim();
  if (!token) {
    return next(fail(401, 'Please sign in again'));
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    return next();
  } catch {
    return next(fail(401, 'Please sign in again'));
  }
}
