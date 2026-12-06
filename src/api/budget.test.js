
import { get, post, put, del } from './client';

import {
    getBudget,
    getBudgetSummary,
    saveBudgetReport,
    clearBudget,
    getIncome,
    addIncome,
    updateIncome,
    deleteIncome,
    getExpenses,
    addExpense,
    updateExpense,
    deleteExpense,
    normalizeBudgetSummary
} from './budget';

jest.mock('./client', () => ({
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    del: jest.fn()
}));

const sampleBudget = {
    income: [
        {
            incomeId: 1,
            name: 'Salary',
            amountMonthlyCents: 350000
        }
    ],
    expenses: [
        {
            expenseId: 1,
            name: 'Rent',
            amountMonthlyCents: 120000
        }
    ],
    totalIncomeCents: 350000,
    totalExpensesCents: 120000,
    remainingCents: 230000,
    expensePercentage: 34.29,
    hasBudget: true
};

const item = {
    name: 'Test Record',
    amountMonthlyCents: 10000
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe('Budget API endpoints', () => {
    test('retrieves complete budget', () => {
        getBudget();

        expect(get).toHaveBeenCalledWith(
            '/budget',
            {}
        );
    });

    test('saves complete budget report', () => {
        const report = {
            income: [item],
            expenses: []
        };

        saveBudgetReport(report);

        expect(put).toHaveBeenCalledWith(
            '/budget',
            report,
            {}
        );
    });

    test('clears complete budget', () => {
        clearBudget();

        expect(del).toHaveBeenCalledWith(
            '/budget',
            {}
        );
    });

    test('retrieves income records', () => {
        getIncome();

        expect(get).toHaveBeenCalledWith(
            '/budget/income',
            {}
        );
    });

    test('creates income record', () => {
        addIncome(item);

        expect(post).toHaveBeenCalledWith(
            '/budget/income',
            item,
            {}
        );
    });

    test('updates income record', () => {
        updateIncome(1, item);

        expect(put).toHaveBeenCalledWith(
            '/budget/income/1',
            item,
            {}
        );
    });

    test('deletes income record', () => {
        deleteIncome(1);

        expect(del).toHaveBeenCalledWith(
            '/budget/income/1',
            {}
        );
    });

    test('retrieves expense records', () => {
        getExpenses();

        expect(get).toHaveBeenCalledWith(
            '/budget/expenses',
            {}
        );
    });

    test('creates expense record', () => {
        addExpense(item);

        expect(post).toHaveBeenCalledWith(
            '/budget/expenses',
            item,
            {}
        );
    });

    test('updates expense record', () => {
        updateExpense(1, item);

        expect(put).toHaveBeenCalledWith(
            '/budget/expenses/1',
            item,
            {}
        );
    });

    test('deletes expense record', () => {
        deleteExpense(1);

        expect(del).toHaveBeenCalledWith(
            '/budget/expenses/1',
            {}
        );
    });
});

describe('Budget summary normalization', () => {
    test('converts cents to dollars', () => {
        const result = normalizeBudgetSummary(
            sampleBudget
        );

        expect(result.totalIncome).toBe(3500);
        expect(result.totalExpenses).toBe(1200);
        expect(result.remaining).toBe(2300);
    });

    test('preserves original integer-cent totals', () => {
        const result = normalizeBudgetSummary(
            sampleBudget
        );

        expect(result.totalIncomeCents).toBe(350000);
        expect(result.totalExpensesCents).toBe(120000);
        expect(result.remainingCents).toBe(230000);
    });

    test('preserves backend percentage', () => {
        const result = normalizeBudgetSummary(
            sampleBudget
        );

        expect(result.expensePercentage).toBe(34.29);
    });

    test('preserves negative remaining balance', () => {
        const result = normalizeBudgetSummary({
            ...sampleBudget,
            totalIncomeCents: 100000,
            totalExpensesCents: 120000,
            remainingCents: -20000,
            expensePercentage: 120
        });

        expect(result.remaining).toBe(-200);
        expect(result.expensePercentage).toBe(120);
    });

    test('handles zero income percentage', () => {
        const result = normalizeBudgetSummary({
            ...sampleBudget,
            totalIncomeCents: 0,
            remainingCents: -120000,
            expensePercentage: 0
        });

        expect(result.expensePercentage).toBeNull();
    });

    test('handles empty budget', () => {
        const result = normalizeBudgetSummary({
            income: [],
            expenses: [],
            totalIncomeCents: 0,
            totalExpensesCents: 0,
            remainingCents: 0,
            expensePercentage: 0,
            hasBudget: false
        });

        expect(result.hasBudget).toBe(false);
        expect(result.totalIncome).toBe(0);
        expect(result.totalExpenses).toBe(0);
        expect(result.remaining).toBe(0);
        expect(result.breakdown).toEqual([]);
    });

    test('creates expense breakdown', () => {
        const result = normalizeBudgetSummary(
            sampleBudget
        );

        expect(result.breakdown).toEqual([
            {
                expenseId: 1,
                name: 'Rent',
                value: 1200,
                amountMonthlyCents: 120000
            }
        ]);
    });

    test('retrieves and normalizes saved budget', async () => {
        get.mockResolvedValueOnce(sampleBudget);

        const result = await getBudgetSummary();

        expect(get).toHaveBeenCalledWith(
            '/budget',
            {}
        );

        expect(result.totalIncome).toBe(3500);
        expect(result.remaining).toBe(2300);
    });

    test('propagates API request failures', async () => {
        get.mockRejectedValueOnce(
            new Error('Backend unavailable')
        );

        await expect(
            getBudgetSummary()
        ).rejects.toThrow('Backend unavailable');
    });
});
