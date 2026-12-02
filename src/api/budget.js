// User_Income and User_Expenses tables: { name, amountMonthlyCents } per row.
// Used by: Budget page (income/expense report), Dashboard
// ("Reported Income", "Reported Expenses", Budget Breakdown pie chart).
// NOTE: these endpoints are not in the backend yet.
import { get, post, put, del } from './client';
import { centsToDollars } from './money';

// ---- Income ----
export const getIncome = (userId, options) => get(`/users/${userId}/income`, options);

// { name, amountMonthlyCents }
export const addIncome = (userId, income, options) => post(`/users/${userId}/income`, income, options);

export const updateIncome = (incomeId, changes, options) => put(`/income/${incomeId}`, changes, options);

export const deleteIncome = (incomeId, options) => del(`/income/${incomeId}`, options);

// ---- Expenses ----
export const getExpenses = (userId, options) => get(`/users/${userId}/expenses`, options);

// { name, amountMonthlyCents }  e.g. { name: 'Rent', amountMonthlyCents: 85000 }
export const addExpense = (userId, expense, options) => post(`/users/${userId}/expenses`, expense, options);

export const updateExpense = (expenseId, changes, options) => put(`/expenses/${expenseId}`, changes, options);

export const deleteExpense = (expenseId, options) => del(`/expenses/${expenseId}`, options);

// ---- Combined ----
// Everything the Budget page and Dashboard need in one call, in dollars.
// -> { income, expenses, totalIncome, totalExpenses, remaining,
//      breakdown: [{ name, value }] }   (breakdown is ready for the recharts Pie)
export async function getBudgetSummary(userId, options) {
  const [income, expenses] = await Promise.all([
    getIncome(userId, options),
    getExpenses(userId, options),
  ]);
  const sum = (rows) => rows.reduce((total, row) => total + centsToDollars(row.amountMonthlyCents), 0);
  const totalIncome = sum(income);
  const totalExpenses = sum(expenses);
  return {
    income,
    expenses,
    totalIncome,
    totalExpenses,
    remaining: totalIncome - totalExpenses,
    breakdown: expenses.map((row) => ({ name: row.name, value: centsToDollars(row.amountMonthlyCents) })),
  };
}
