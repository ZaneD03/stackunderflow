
import { get, post, put, del } from './client';
import { centsToDollars } from './money';

// ==========================================
// Transaction endpoints
// ==========================================

const transactionPath = transactionId =>
    `/transactions/${encodeURIComponent(transactionId)}`;

// Retrieve transactions belonging to the
// currently authenticated user.
//
// Optional filter:
// { month: '2026-12' }

export const getTransactions = (
    { month } = {},
    options = {}
) =>
    get('/transactions', {
        ...options,
        query: month ? { month } : {}
    });

// Retrieve an individual transaction.

export const getTransaction = (
    transactionId,
    options = {}
) =>
    get(transactionPath(transactionId), options);

// Create a manual transaction.
//
// Expected body:
// {
//     name: 'Weekly Groceries',
//     date: '2026-12-03',
//     amountCents: 25000
// }
//
// Name and amount are required.
// Date is optional during creation.
//
// Automatically generated transactions
// are created by their associated backend
// financial operations.

export const addTransaction = (
    transaction,
    options = {}
) =>
    post('/transactions', transaction, options);

// Update an existing transaction.

export const updateTransaction = (
    transactionId,
    changes,
    options = {}
) =>
    put(
        transactionPath(transactionId),
        changes,
        options
    );

// Delete an existing transaction.

export const deleteTransaction = (
    transactionId,
    options = {}
) =>
    del(transactionPath(transactionId), options);

// Retrieve monthly totals calculated by the backend.

export const getMonthlyTransactionTotals = (
    options = {}
) =>
    get('/transactions/monthly-totals', options);

// ==========================================
// Transaction normalization
// ==========================================

export function normalizeTransaction(transaction) {
    if (!transaction) {
        return null;
    }

    const transactionType =
        transaction.transactionType ?? 'manual';

    return {
        ...transaction,

        name:
            transaction.name?.trim() ||
            'Transaction',

        transactionType,

        wishlistItemId:
            transaction.wishlistItemId ?? null,

        isEditable:
            transaction.isEditable !== false &&
            transactionType === 'manual',

        amount: centsToDollars(
            transaction.amountCents
        ),

        calendarDate:
            transaction.date.slice(0, 10),

        month:
            transaction.date.slice(0, 7)
    };
}

export function normalizeMonthlyTotal(total) {
    return {
        ...total,

        totalAmount: centsToDollars(
            total.totalAmountCents
        )
    };
}

// ==========================================
// Frontend-friendly retrieval helpers
// ==========================================

export async function getTransactionDetails(
    transactionId,
    options = {}
) {
    const transaction = await getTransaction(
        transactionId,
        options
    );

    return normalizeTransaction(transaction);
}

export async function getTransactionHistory(
    filters = {},
    options = {}
) {
    const transactions = await getTransactions(
        filters,
        options
    );

    return transactions.map(normalizeTransaction);
}

export async function getLatestTransaction(
    options = {}
) {
    const transactions = await getTransactionHistory(
        {},
        options
    );

    // The backend already sorts newest first.
    return transactions[0] ?? null;
}

export async function getRecentTransactions(
    limit = 5,
    options = {}
) {
    const transactions = await getTransactionHistory(
        {},
        options
    );

    return transactions.slice(0, limit);
}

export async function getMonthlyTotals(
    options = {}
) {
    const totals = await getMonthlyTransactionTotals(
        options
    );

    return totals.map(normalizeMonthlyTotal);
}

// ==========================================
// Financial summary helpers
// ==========================================

export async function getTransactionSummary(
    filters = {},
    options = {}
) {
    const transactions = await getTransactionHistory(
        filters,
        options
    );

    const totalAmountCents = transactions.reduce(
        (total, transaction) =>
            total + transaction.amountCents,
        0
    );

    return {
        transactions,

        transactionCount: transactions.length,

        totalAmountCents,

        totalAmount: centsToDollars(
            totalAmountCents
        ),

        hasTransactions: transactions.length > 0,

        latestTransaction: transactions[0] ?? null
    };
}
