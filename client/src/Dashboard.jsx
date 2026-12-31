import { useCallback, useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import api, { message } from './api';

const inr = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n);
const todayInput = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

const emptyForm = () => ({
  type: 'income',
  category: '',
  amount: '',
  date: todayInput(),
  paymentStatus: 'completed',
  description: '',
});

export default function Dashboard({ onLogout }) {
  const [user, setUser] = useState(null);
  const [summary, setSummary] = useState(null);
  const [list, setList] = useState({ items: [], total: 0, page: 1, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: '', type: '', paymentStatus: '' });
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (targetPage = page) => {
    try {
      const params = { page: targetPage };
      if (filters.type) params.type = filters.type;
      if (filters.paymentStatus) params.paymentStatus = filters.paymentStatus;
      if (filters.search.trim()) params.search = filters.search.trim();

      const [s, t] = await Promise.all([api.get('/dashboard'), api.get('/transactions', { params })]);
      setSummary(s.data.data);
      setList(t.data.data);
      setError('');
    } catch (e) {
      if (e.response?.status === 401) onLogout();
      else setError(message(e));
    }
  }, [page, filters, onLogout]);

  useEffect(() => {
    let active = true;
    api.get('/auth/me')
      .then((res) => { if (active) setUser(res.data.data); })
      .catch((e) => { if (active && e.response?.status === 401) onLogout(); });
    return () => { active = false; };
  }, [onLogout]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(action, successMessage = '') {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const nextPage = await action();
      if (nextPage !== undefined && nextPage !== page) {
        setPage(nextPage);
      } else {
        await load(nextPage ?? page);
      }
      if (successMessage) setNotice(successMessage);
    } catch (e) {
      if (e.response?.status === 401) onLogout();
      else setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const payload = {
      ...form,
      category: form.category.trim(),
      description: form.description.trim(),
    };
    if (editingId) {
      run(async () => {
        await api.put(`/transactions/${editingId}`, payload);
        setEditingId(null);
        setForm(emptyForm());
      }, 'Transaction updated.');
    } else {
      run(async () => {
        await api.post('/transactions', payload);
        setForm(emptyForm());
        return 1;
      }, 'Transaction added.');
    }
  }

  function startEdit(tx) {
    setEditingId(tx._id);
    setConfirmDeleteId(null);
    setError('');
    setNotice('');
    setForm({
      type: tx.type,
      category: tx.category,
      amount: (tx.amountPaise / 100).toString(),
      date: tx.date.slice(0, 10),
      paymentStatus: tx.paymentStatus,
      description: tx.description || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm());
  }

  function handleDelete(id) {
    const isLastOnPage = list.items.length === 1 && page > 1;
    run(async () => {
      await api.delete(`/transactions/${id}`);
      setConfirmDeleteId(null);
      if (editingId === id) cancelEdit();
      return isLastOnPage ? Math.max(1, page - 1) : page;
    }, 'Transaction deleted.');
  }

  function updateFilter(key, value) {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function clearFilters() {
    setPage(1);
    setFilters({ search: '', type: '', paymentStatus: '' });
  }

  if (!summary) {
    return (
      <main className="max-w-6xl mx-auto p-6">
        <p className={error ? 'text-red-600' : 'text-slate-600'}>{error || 'Loading dashboard…'}</p>
      </main>
    );
  }

  const hasActiveFilters = Boolean(filters.search.trim() || filters.type || filters.paymentStatus);
  const cards = [
    ['Cash balance', summary.balance, summary.balance < 0 ? 'text-red-600' : 'text-slate-900'],
    ['Income this month', summary.income, 'text-green-700'],
    ['Expenses this month', summary.expense, 'text-red-600'],
    ['Net cash flow', summary.net, summary.net < 0 ? 'text-red-600' : 'text-green-700'],
  ];

  return (
    <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
      <header className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">CashFlow360</h1>
          {user && (
            <p className="text-sm text-slate-500">
              {user.name} · <span className="capitalize">{user.role}</span>
            </p>
          )}
        </div>
        <button className="btn-secondary" onClick={onLogout}>Sign out</button>
      </header>

      {error && <p role="alert" className="text-red-700 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">{error}</p>}
      {notice && <p role="status" className="text-green-800 text-sm bg-green-50 border border-green-200 rounded-lg px-4 py-2.5">{notice}</p>}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value, color]) => (
          <div key={label} className="card">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
            <p className={`text-2xl font-semibold mt-1 ${color}`}>{inr(value)}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pending receivables (Income)</p>
            <p className="text-lg font-semibold text-amber-700 mt-0.5">{inr(summary.pendingIncome ?? 0)}</p>
          </div>
          <span className="text-xs bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full font-medium">Awaiting receipt</span>
        </div>
        <div className="card flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pending payables (Expenses)</p>
            <p className="text-lg font-semibold text-amber-700 mt-0.5">{inr(summary.pendingExpense ?? 0)}</p>
          </div>
          <span className="text-xs bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full font-medium">Due outgoing</span>
        </div>
      </section>

      <section className="card h-72">
        {summary.monthly.length ? (
          <ResponsiveContainer>
            <BarChart data={summary.monthly}>
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip formatter={inr} />
              <Legend />
              <Bar dataKey="income" name="Income" fill="#15803d" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expense" name="Expense" fill="#dc2626" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-slate-500 text-sm">
            Add your first completed transaction to see the monthly cash flow chart.
          </div>
        )}
      </section>

      <form onSubmit={handleSubmit} className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {editingId ? 'Edit transaction' : 'Add transaction'}
          </h2>
          {editingId && (
            <button type="button" onClick={cancelEdit} className="text-sm text-slate-600 underline cursor-pointer">
              Cancel edit
            </button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <select
            className="field"
            aria-label="Type"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
          >
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>

          <input
            className="field"
            placeholder="Category (e.g. Sales, Rent, Payroll)"
            maxLength={60}
            required
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />

          <input
            className="field"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="Amount (₹)"
            required
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
          />

          <input
            className="field"
            type="date"
            aria-label="Date"
            required
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />

          <select
            className="field"
            aria-label="Status"
            value={form.paymentStatus}
            onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}
          >
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
          </select>

          <input
            className="field"
            placeholder="Description / note (optional)"
            maxLength={200}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
        <div className="flex gap-2">
          <button className="btn" disabled={busy}>
            {busy ? 'Saving…' : editingId ? 'Save changes' : 'Add transaction'}
          </button>
          {editingId && (
            <button type="button" className="btn-secondary" disabled={busy} onClick={cancelEdit}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <section className="card space-y-4">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Transactions</h2>
          <div className="flex flex-wrap gap-2 items-center">
            <input
              className="field w-52"
              type="search"
              placeholder="Search category or note…"
              aria-label="Search transactions"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
            />
            <select
              className="field w-36"
              aria-label="Filter by type"
              value={filters.type}
              onChange={(e) => updateFilter('type', e.target.value)}
            >
              <option value="">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
            <select
              className="field w-36"
              aria-label="Filter by status"
              value={filters.paymentStatus}
              onChange={(e) => updateFilter('paymentStatus', e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="completed">Completed</option>
              <option value="pending">Pending</option>
            </select>
            {hasActiveFilters && (
              <button type="button" className="btn-secondary" onClick={clearFilters}>
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-slate-500 border-b border-slate-200">
                <th className="pb-2 font-medium">Date</th>
                <th className="pb-2 font-medium">Category</th>
                <th className="pb-2 font-medium">Description</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 font-medium">Amount</th>
                <th className="pb-2 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    {hasActiveFilters ? 'No transactions match your filters.' : 'No transactions recorded yet.'}
                  </td>
                </tr>
              ) : (
                list.items.map((t) => (
                  <tr key={t._id} className="border-t border-slate-200">
                    <td className="py-2.5 whitespace-nowrap">{t.date.slice(0, 10)}</td>
                    <td className="py-2.5 font-medium text-slate-800">{t.category}</td>
                    <td className="py-2.5 text-slate-500 max-w-xs truncate">{t.description || '—'}</td>
                    <td className="py-2.5">
                      <span
                        className={`inline-block text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
                          t.paymentStatus === 'completed'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {t.paymentStatus}
                      </span>
                    </td>
                    <td className={`py-2.5 font-medium whitespace-nowrap ${t.type === 'income' ? 'text-green-700' : 'text-red-600'}`}>
                      {t.type === 'income' ? '+' : '−'}{inr(t.amountPaise / 100)}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        className="text-blue-900 underline cursor-pointer disabled:opacity-40"
                        disabled={busy}
                        onClick={() => startEdit(t)}
                      >
                        Edit
                      </button>
                      {confirmDeleteId === t._id ? (
                        <>
                          <button
                            type="button"
                            className="text-red-700 font-semibold underline cursor-pointer disabled:opacity-40"
                            disabled={busy}
                            onClick={() => handleDelete(t._id)}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            className="text-slate-600 underline cursor-pointer"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="text-red-600 underline cursor-pointer disabled:opacity-40"
                          disabled={busy}
                          onClick={() => setConfirmDeleteId(t._id)}
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-sm">
          <span className="text-slate-500">
            Page {list.page || page} of {list.totalPages || 1} · {list.total} transaction{list.total === 1 ? '' : 's'}
          </span>
          <div className="flex gap-4">
            <button
              type="button"
              disabled={page <= 1}
              className="underline disabled:opacity-40 cursor-pointer disabled:cursor-default"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= (list.totalPages || Math.max(1, Math.ceil(list.total / 10)))}
              className="underline disabled:opacity-40 cursor-pointer disabled:cursor-default"
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
