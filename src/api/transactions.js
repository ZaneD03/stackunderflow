// Transactions table: transaction_id, user_id, date, amount_cents.
// Used by: FinancialSummary (transactions by month), Dashboard (activity
// tables, Monthly Savings bar chart), AccountHeader (last deposit).
// NOTE: these endpoints are not in the backend yet.
import { get, post, del } from './client';
import { centsToDollars } from './money';

// month is optional, 'YYYY-MM' (matches the FinancialSummary month picker).
export const getTransactions = (userId, { month } = {}, options) =>
  get(`/users/${userId}/transactions`, { ...options, query: { month } });

// { date: 'YYYY-MM-DD', amountCents }  (negative amountCents = money out)
export const addTransaction = (userId, transaction, options) =>
  post(`/users/${userId}/transactions`, transaction, options);

export const deleteTransaction = (transactionId, options) => del(`/transactions/${transactionId}`, options);

// Most recent positive transaction -> { date, amount } in dollars, or null.
export async function getLastDeposit(userId, options) {
  const transactions = await getTransactions(userId, {}, options);
  const deposits = transactions
    .filter((t) => t.amountCents > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!deposits.length) return null;
  return { date: deposits[0].date, amount: centsToDollars(deposits[0].amountCents) };
}

// Net amount per month, oldest first, ready for the Dashboard BarChart:
// -> [{ month: '2026-09', savings: 450 }, ...]
export async function getMonthlyTotals(userId, options) {
  const transactions = await getTransactions(userId, {}, options);
  const totals = {};
  transactions.forEach((t) => {
    const month = t.date.slice(0, 7);
    totals[month] = (totals[month] || 0) + centsToDollars(t.amountCents);
  });
  return Object.keys(totals).sort().map((month) => ({ month, savings: totals[month] }));
}
