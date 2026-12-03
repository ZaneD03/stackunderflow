
import { get } from './client';

import { centsToDollars } from './money';

import { normalizeBudgetSummary } from './budget';

import { normalizeAccountsOverview } from './accounts';

import { normalizeEmergencyFund } from './emergencyFund';

import { normalizeWishlist } from './wishlists';

import { normalizeMonthlyGoal } from './monthlyGoals';

import {
    normalizeTransaction,
    normalizeMonthlyTotal
} from './transactions';

// ==========================================
// Dashboard endpoint
// ==========================================

// Retrieve the authenticated user's
// consolidated financial Dashboard.

export const getDashboard = (options = {}) =>
    get('/dashboard', options);

// ==========================================
// Monthly financial goals normalization
// ==========================================

export function normalizeDashboardMonthlyGoals(summary) {
    return {
        ...summary,

        goals: (summary.goals ?? [])
            .map(normalizeMonthlyGoal),

        totalAmount: centsToDollars(
            summary.totalAmountCents
        )
    };
}

// ==========================================
// Emergency savings normalization
// ==========================================

export function normalizeDashboardEmergencyFund(fund) {
    if (!fund) {
        return {
            progress: 0,
            fund: null,
            current: 0,
            goal: 0,
            remaining: 0,
            percent: 0,
            displayPercent: 0,
            goalReached: false
        };
    }

    const normalized = normalizeEmergencyFund(fund);

    return {
        progress: normalized.progress,

        fund: normalized,

        current: normalized.current,

        goal: normalized.goal,

        remaining: normalized.remaining,

        percent: normalized.percent,

        displayPercent: normalized.displayPercent,

        goalReached: normalized.goalReached
    };
}

// ==========================================
// Consolidated Dashboard normalization
// ==========================================

export function normalizeDashboardData(response) {
    const accounts = normalizeAccountsOverview(
        response.accounts
    );

    const emergencyFund =
        normalizeDashboardEmergencyFund(
            response.accounts.emergencyFund
        );

    return {
        user: response.user,

        budget: normalizeBudgetSummary(
            response.budget
        ),

        accounts,

        accountProgress:
            accounts.accountProgress,

        hasEmergencyFund:
            accounts.hasEmergencyFund,

        additionalAccountsUnlocked:
            accounts.additionalAccountsUnlocked,

        emergencyFund,

        wishlists: (response.wishlists ?? [])
            .map(normalizeWishlist),

        monthlyGoals:
            normalizeDashboardMonthlyGoals(
                response.monthlyGoals
            ),

        recentTransactions:
            (response.recentTransactions ?? [])
                .map(normalizeTransaction),

        monthlyTotals:
            (response.monthlyTotals ?? [])
                .map(normalizeMonthlyTotal)
    };
}

// ==========================================
// Frontend-friendly Dashboard retrieval
// ==========================================

export async function getDashboardData(
    options = {}
) {
    const response = await getDashboard(options);

    return normalizeDashboardData(response);
}
