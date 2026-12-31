import Transaction from '../models/Transaction.js';
import { handle, fail } from '../utils/http.js';
import { assertObjectId, readTransaction } from '../validators/index.js';

// every query is scoped to the businessId inside the verified token
const own = (req) => ({ _id: req.params.id, businessId: req.user.businessId });
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const list = handle(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const filter = { businessId: req.user.businessId };

  if (['income', 'expense'].includes(req.query.type)) {
    filter.type = req.query.type;
  }
  if (['completed', 'pending'].includes(req.query.paymentStatus)) {
    filter.paymentStatus = req.query.paymentStatus;
  }
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const pattern = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    filter.$or = [{ category: pattern }, { description: pattern }];
  }

  const [items, total] = await Promise.all([
    Transaction.find(filter).sort({ date: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
    Transaction.countDocuments(filter),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  res.json({ success: true, data: { items, total, page, totalPages, limit } });
});

export const create = handle(async (req, res) => {
  const data = await Transaction.create({
    ...readTransaction(req.body),
    businessId: req.user.businessId,
    createdBy: req.user.id,
  });
  res.status(201).json({ success: true, data });
});

export const update = handle(async (req, res) => {
  assertObjectId(req.params.id, 'transaction ID');
  const data = await Transaction.findOneAndUpdate(
    own(req),
    readTransaction(req.body),
    { new: true, runValidators: true }
  );
  if (!data) throw fail(404, 'Transaction not found');
  res.json({ success: true, data });
});

export const remove = handle(async (req, res) => {
  assertObjectId(req.params.id, 'transaction ID');
  if (!(await Transaction.findOneAndDelete(own(req)))) {
    throw fail(404, 'Transaction not found');
  }
  res.json({ success: true });
});
