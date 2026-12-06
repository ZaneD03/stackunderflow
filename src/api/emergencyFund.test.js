
import { get, post, put } from './client';

import {
    getEmergencyFund,
    createEmergencyFund,
    updateEmergencyFundGoal,
    depositEmergencyFund,
    withdrawEmergencyFund,
    normalizeEmergencyFund,
    getEmergencyFundProgress
} from './emergencyFund';

jest.mock('./client', () => ({
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn()
}));

const fund = {
    emergencyFundId: 4,
    userId: 5,
    name: 'Emergency Savings',
    amountCents: 25000,
    goalNumberCents: 150000,
    remainingCents: 125000,
    progressPercentage: 16.67,
    goalReached: false
};

beforeEach(() => {
    jest.resetAllMocks();
});

describe('Emergency fund API requests', () => {

    test('retrieves the authenticated emergency fund', async () => {
        get.mockResolvedValue(fund);

        await expect(
            getEmergencyFund()
        ).resolves.toEqual(fund);

        expect(get).toHaveBeenCalledWith(
            '/emergency-fund',
            {}
        );
    });

    test('creates an emergency fund with initial savings', async () => {
        post.mockResolvedValue(fund);

        await createEmergencyFund(150000, 25000);

        expect(post).toHaveBeenCalledWith(
            '/emergency-fund',
            {
                goalNumberCents: 150000,
                amountCents: 25000
            },
            {}
        );
    });

    test('defaults initial savings to zero', async () => {
        post.mockResolvedValue(fund);

        await createEmergencyFund(150000);

        expect(post).toHaveBeenCalledWith(
            '/emergency-fund',
            {
                goalNumberCents: 150000,
                amountCents: 0
            },
            {}
        );
    });

    test('updates the savings goal', async () => {
        put.mockResolvedValue(fund);

        await updateEmergencyFundGoal(200000);

        expect(put).toHaveBeenCalledWith(
            '/emergency-fund/goal',
            { goalNumberCents: 200000 },
            {}
        );
    });

    test('deposits the specified amount in cents', async () => {
        post.mockResolvedValue(fund);

        await depositEmergencyFund(5000);

        expect(post).toHaveBeenCalledWith(
            '/emergency-fund/deposit',
            { amountCents: 5000 },
            {}
        );
    });

    test('withdraws the specified amount in cents', async () => {
        post.mockResolvedValue(fund);

        await withdrawEmergencyFund(1000);

        expect(post).toHaveBeenCalledWith(
            '/emergency-fund/withdraw',
            { amountCents: 1000 },
            {}
        );
    });

    test('forwards request options', async () => {
        const options = {
            signal: new AbortController().signal
        };

        post.mockResolvedValue(fund);

        await depositEmergencyFund(5000, options);

        expect(post).toHaveBeenCalledWith(
            '/emergency-fund/deposit',
            { amountCents: 5000 },
            options
        );
    });

    test('propagates insufficient funds errors', async () => {
        const error = {
            status: 400,
            message: 'Insufficient funds'
        };

        post.mockRejectedValue(error);

        await expect(
            withdrawEmergencyFund(50000)
        ).rejects.toEqual(error);
    });

    test('propagates duplicate fund errors', async () => {
        const error = {
            status: 409,
            message: 'Emergency fund already exists'
        };

        post.mockRejectedValue(error);

        await expect(
            createEmergencyFund(100000)
        ).rejects.toEqual(error);
    });

    test('propagates unauthorized mutation errors', async () => {
        const error = {
            status: 401,
            message: 'Unauthorized'
        };

        post.mockRejectedValue(error);

        await expect(
            depositEmergencyFund(1000)
        ).rejects.toEqual(error);
    });

});

describe('Emergency fund normalization and progression', () => {

    test('normalizes emergency fund monetary values', () => {
        const result = normalizeEmergencyFund(fund);

        expect(result.current).toBe(250);
        expect(result.goal).toBe(1500);
        expect(result.remaining).toBe(1250);
        expect(result.percent).toBe(16.67);
    });

    test('generates the typed emergency account identifier', () => {
        const result = normalizeEmergencyFund(fund);

        expect(result.accountId).toBe('emergency-4');
        expect(result.accountType).toBe('emergency');
    });

    test('returns null for a missing emergency fund', () => {
        expect(normalizeEmergencyFund(null)).toBeNull();
    });

    test('returns progression state one for incomplete goals', async () => {
        get.mockResolvedValue(fund);

        const result = await getEmergencyFundProgress();

        expect(result.progress).toBe(1);
        expect(result.goalReached).toBe(false);
        expect(result.percent).toBe(16.67);
    });

    test('returns progression state two for completed goals', async () => {
        get.mockResolvedValue({
            ...fund,
            amountCents: 150000,
            remainingCents: 0,
            progressPercentage: 100,
            goalReached: true
        });

        const result = await getEmergencyFundProgress();

        expect(result.progress).toBe(2);
        expect(result.goalReached).toBe(true);
        expect(result.percent).toBe(100);
    });

    test('caps displayed progress above the savings goal', async () => {
        get.mockResolvedValue({
            ...fund,
            amountCents: 180000,
            remainingCents: 0,
            progressPercentage: 120,
            goalReached: true
        });

        const result = await getEmergencyFundProgress();

        expect(result.progress).toBe(2);
        expect(result.percent).toBe(120);
        expect(result.displayPercent).toBe(100);
    });

    test('uses goalReached rather than rounded percentage for eligibility', async () => {
        get.mockResolvedValue({
            ...fund,
            amountCents: 149999,
            remainingCents: 1,
            progressPercentage: 100,
            goalReached: false
        });

        const result = await getEmergencyFundProgress();

        expect(result.percent).toBe(100);
        expect(result.progress).toBe(1);
        expect(result.goalReached).toBe(false);
    });

    test('returns progression state zero when no fund exists', async () => {
        get.mockRejectedValue({ status: 404 });

        const result = await getEmergencyFundProgress();

        expect(result.progress).toBe(0);
        expect(result.fund).toBeNull();
        expect(result.current).toBe(0);
        expect(result.goalReached).toBe(false);
    });

    test('does not interpret unauthorized access as a missing fund', async () => {
        const error = { status: 401 };

        get.mockRejectedValue(error);

        await expect(
            getEmergencyFundProgress()
        ).rejects.toEqual(error);
    });

    test('does not interpret server failures as a missing fund', async () => {
        const error = { status: 500 };

        get.mockRejectedValue(error);

        await expect(
            getEmergencyFundProgress()
        ).rejects.toEqual(error);
    });

});
