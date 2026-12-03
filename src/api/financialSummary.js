
import { get } from './client';

import { normalizeBudgetSummary } from './budget';

import {
    normalizeDashboardEmergencyFund,
    normalizeDashboardMonthlyGoals
} from './dashboard';

import {
    normalizeTransaction,
    normalizeMonthlyTotal
} from './transactions';

// Preserve null values for unavailable statistics.
const toDollars = cents =>
    cents == null ? null : cents / 100;

// ==========================================
// Financial Summary endpoint
// ==========================================

export const getFinancialSummary = (
    { month } = {},
    options = {}
) => get('/financial-summary', {
    ...options,
    query: month ? { month } : {}
});

// ==========================================
// Budget analysis normalization
// ==========================================

export function normalizeBudgetAnalysis(analysis) {
    return {
        ...analysis,

        totalIncome:
            toDollars(analysis.totalIncomeCents),

        totalExpenses:
            toDollars(analysis.totalExpensesCents),

        remaining:
            toDollars(analysis.remainingCents),

        monthlyTargets:
            toDollars(analysis.monthlyTargetsCents),

        unallocatedBudget:
            toDollars(analysis.unallocatedBudgetCents)
    };
}

// ==========================================
// Transaction report normalization
// ==========================================

export function normalizeTransactionReport(report) {
    return {
        ...report,

        totalAmount:
            toDollars(report.totalAmountCents),

        averageAmount:
            toDollars(report.averageAmountCents),

        largestAmount:
            toDollars(report.largestAmountCents),

        smallestAmount:
            toDollars(report.smallestAmountCents),

        latestTransaction: report.latestTransaction
            ? normalizeTransaction(report.latestTransaction)
            : null,

        transactions: (report.transactions ?? [])
            .map(normalizeTransaction)
    };
}

// ==========================================
// Consolidated report normalization
// ==========================================

export function normalizeFinancialSummary(response) {
    return {
        month: response.month,

        generatedAtUtc: response.generatedAtUtc,

        budget: normalizeBudgetSummary(
            response.budget
        ),

        budgetAnalysis: normalizeBudgetAnalysis(
            response.budgetAnalysis
        ),

        emergencyFund: normalizeDashboardEmergencyFund(
            response.emergencyFund
        ),

        monthlyGoals: normalizeDashboardMonthlyGoals(
            response.monthlyGoals
        ),

        transactionReport: normalizeTransactionReport(
            response.transactionReport
        ),

        monthlyTotals: (response.monthlyTotals ?? [])
            .map(normalizeMonthlyTotal),

        insights: response.insights ?? []
    };
}

// ==========================================
// Frontend-ready financial report
// ==========================================

export async function getFinancialSummaryData(
    filters = {},
    options = {}
) {
    const response = await getFinancialSummary(
        filters,
        options
    );

    return normalizeFinancialSummary(response);
}
