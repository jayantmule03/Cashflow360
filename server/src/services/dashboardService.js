import mongoose from 'mongoose';
import Transaction from '../models/Transaction.js';

export function getTodayCutoffIST(referenceDate = new Date()) {
  const todayIST = referenceDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return {
    todayIST,
    currentMonth: todayIST.slice(0, 7),
    cutoffDate: new Date(`${todayIST}T23:59:59.999Z`),
  };
}

export async function getSummary(businessId) {
  const objectBusinessId = new mongoose.Types.ObjectId(businessId);
  const { currentMonth, cutoffDate } = getTodayCutoffIST();

  const [completedRows, pendingRows] = await Promise.all([
    Transaction.aggregate([
      {
        $match: {
          businessId: objectBusinessId,
          paymentStatus: 'completed',
          date: { $lte: cutoffDate },
        },
      },
      {
        $group: {
          _id: {
            month: { $dateToString: { format: '%Y-%m', date: '$date' } },
            type: '$type',
          },
          sum: { $sum: '$amountPaise' },
        },
      },
      { $sort: { '_id.month': 1 } },
    ]),
    Transaction.aggregate([
      {
        $match: {
          businessId: objectBusinessId,
          paymentStatus: 'pending',
        },
      },
      {
        $group: {
          _id: '$type',
          sum: { $sum: '$amountPaise' },
        },
      },
    ]),
  ]);

  const months = {};
  let balancePaise = 0;
  for (const { _id, sum } of completedRows) {
    months[_id.month] ??= { month: _id.month, income: 0, expense: 0 };
    months[_id.month][_id.type] = sum / 100;
    balancePaise += _id.type === 'income' ? sum : -sum;
  }

  let pendingIncomePaise = 0;
  let pendingExpensePaise = 0;
  for (const { _id, sum } of pendingRows) {
    if (_id === 'income') pendingIncomePaise = sum;
    if (_id === 'expense') pendingExpensePaise = sum;
  }

  const current = months[currentMonth] ?? { income: 0, expense: 0 };
  return {
    balance: balancePaise / 100,
    income: current.income,
    expense: current.expense,
    net: Math.round((current.income - current.expense) * 100) / 100,
    pendingIncome: pendingIncomePaise / 100,
    pendingExpense: pendingExpensePaise / 100,
    monthly: Object.values(months).slice(-12),
  };
}
