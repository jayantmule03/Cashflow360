import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { handle, fail } from '../utils/http.js';
import { readCredentials, readRegistration } from '../validators/index.js';

const session = (u) => ({
  token: jwt.sign(
    { id: u.id, businessId: u.businessId, role: u.role },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  ),
  user: { name: u.name, email: u.email, role: u.role },
});

export const register = handle(async (req, res) => {
  const { name, email, password } = readRegistration(req.body);
  const user = await User.create({
    name,
    email,
    password: await bcrypt.hash(password, 12),
    businessId: new mongoose.Types.ObjectId(),
  });
  res.status(201).json({ success: true, data: session(user) });
});

export const login = handle(async (req, res) => {
  const { email, password } = readCredentials(req.body);
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw fail(401, 'Wrong email or password');
  }
  res.json({ success: true, data: session(user) });
});

export const me = handle(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw fail(401, 'Account not found');
  res.json({ success: true, data: { name: user.name, email: user.email, role: user.role } });
});
