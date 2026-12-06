
import { get, post, put, del } from './client';
import { centsToDollars } from './money';

// ==========================================
// COMPLETE BUDGET OPERATIONS
// ==========================================

// GET /api/budget
export const getBudget = (options = {}) =>
    get('/budget', options);

// PUT /api/budget
export const saveBudgetReport = (report, options = {}) =>
    put('/budget', report, options);

// DELETE /api/budget
export const clearBudget = (options = {}) =>
    del('/budget', options);

// ==========================================
// INCOME OPERATIONS
// ==========================================

// GET /api/budget/income
export const getIncome = (options = {}) =>
    get('/budget/income', options);

// POST /api/budget/income
export const addIncome = (income, options = {}) =>
    post('/budget/income', income, options);

// PUT /api/budget/income/{id}
export const updateIncome = (
    incomeId,
    changes,
    options = {}
) =>
    put(
        `/budget/income/${incomeId}`,
        changes,
        options
    );

// DELETE /api/budget/income/{id}
export const deleteIncome = (incomeId, options = {}) =>
    del(`/budget/income/${incomeId}`, options);

// ==========================================
// EXPENSE OPERATIONS
// ==========================================

// GET /api/budget/expenses
export const getExpenses = (options = {}) =>
    get('/budget/expenses', options);

// POST /api/budget/expenses
export const addExpense = (expense, options = {}) =>
    post('/budget/expenses', expense, options);

// PUT /api/budget/expenses/{id}
export const updateExpense = (
    expenseId,
    changes,
    options = {}
) =>
    put(
        `/budget/expenses/${expenseId}`,
        changes,
        options
    );

// DELETE /api/budget/expenses/{id}
export const deleteExpense = (
    expenseId,
    options = {}
) =>
    del(`/budget/expenses/${expenseId}`, options);

// ==========================================
// BUDGET SUMMARY TRANSFORMATION
// ==========================================

export function normalizeBudgetSummary(summary) {
    const income = summary.income ?? [];
    const expenses = summary.expenses ?? [];

    return {
        income,
        expenses,

        // Preserve backend financial values in cents.
        totalIncomeCents: summary.totalIncomeCents,
        totalExpensesCents: summary.totalExpensesCents,
        remainingCents: summary.remainingCents,

        // Dollar values for frontend presentation.
        totalIncome: centsToDollars(
            summary.totalIncomeCents
        ),

        totalExpenses: centsToDollars(
            summary.totalExpensesCents
        ),

        remaining: centsToDollars(
            summary.remainingCents
        ),

        // Percentage is undefined when income is zero.
        expensePercentage:
            summary.totalIncomeCents > 0
                ? summary.expensePercentage
                : null,

        hasBudget: summary.hasBudget,

        // Expense breakdown for charts and summaries.
        breakdown: expenses.map(expense => ({
            expenseId: expense.expenseId,
            name: expense.name,
            value: centsToDollars(
                expense.amountMonthlyCents
            ),
            amountMonthlyCents:
                expense.amountMonthlyCents
        }))
    };
}

// ==========================================
// RETRIEVE NORMALIZED BUDGET SUMMARY
// ==========================================

export async function getBudgetSummary(options = {}) {
    const summary = await getBudget(options);

    return normalizeBudgetSummary(summary);
}
