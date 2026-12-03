
import { get } from './client';

import {
    getAccounts,
    getAccount,
    getAccountsOverview,
    getAccountDetails,
    normalizeAccount,
    normalizeAccountsOverview
} from './accounts';

jest.mock('./client', () => ({
    get: jest.fn()
}));

const emergencyAccount = {
    accountId: 'emergency-4',
    resourceId: 4,
    accountType: 'emergency',
    name: 'Emergency Savings',
    amountCents: 25000,
    goalNumberCents: 150000,
    remainingCents: 125000,
    progressPercentage: 16.67,
    goalReached: false,
    itemCount: null
};

const wishlistAccount = {
    accountId: 'wishlist-8',
    resourceId: 8,
    accountType: 'wishlist',
    name: 'Computer Equipment',
    amountCents: null,
    goalNumberCents: null,
    remainingCents: null,
    progressPercentage: null,
    goalReached: null,
    itemCount: 3
};

const overview = {
    accountProgress: 1,
    hasEmergencyFund: true,
    additionalAccountsUnlocked: false,
    totalSavingsCents: 25000,
    accountCount: 1,
    wishlistCount: 0,
    emergencyFund: {
        emergencyFundId: 4,
        userId: 5,
        ...emergencyAccount
    },
    accounts: [emergencyAccount]
};

beforeEach(() => {
    jest.resetAllMocks();
});

describe('Account API requests', () => {

    test('retrieves authenticated account overview', async () => {
        get.mockResolvedValue(overview);

        await expect(getAccounts()).resolves.toEqual(overview);

        expect(get).toHaveBeenCalledWith('/accounts', {});
    });

    test('retrieves an individual account', async () => {
        get.mockResolvedValue(emergencyAccount);

        await expect(
            getAccount('emergency-4')
        ).resolves.toEqual(emergencyAccount);

        expect(get).toHaveBeenCalledWith(
            '/accounts/emergency-4',
            {}
        );
    });

    test('encodes account identifiers', async () => {
        get.mockResolvedValue({});

        await getAccount('invalid/id');

        expect(get).toHaveBeenCalledWith(
            '/accounts/invalid%2Fid',
            {}
        );
    });

    test('forwards request options', async () => {
        const options = {
            signal: new AbortController().signal
        };

        get.mockResolvedValue(overview);

        await getAccounts(options);

        expect(get).toHaveBeenCalledWith(
            '/accounts',
            options
        );
    });

    test('propagates unauthorized errors', async () => {
        const error = {
            status: 401,
            message: 'Unauthorized'
        };

        get.mockRejectedValue(error);

        await expect(
            getAccountsOverview()
        ).rejects.toEqual(error);
    });

    test('propagates account not found errors', async () => {
        const error = {
            status: 404,
            message: 'Account not found'
        };

        get.mockRejectedValue(error);

        await expect(
            getAccountDetails('emergency-999')
        ).rejects.toEqual(error);
    });

    test('propagates network errors', async () => {
        const error = {
            status: 0,
            message: 'Network unavailable'
        };

        get.mockRejectedValue(error);

        await expect(
            getAccountsOverview()
        ).rejects.toEqual(error);
    });

});

describe('Account normalization', () => {

    test('converts savings cents to dollars', () => {
        const result = normalizeAccount(emergencyAccount);

        expect(result.current).toBe(250);
        expect(result.goal).toBe(1500);
        expect(result.remaining).toBe(1250);
        expect(result.percent).toBe(16.67);
        expect(result.displayPercent).toBe(16.67);
    });

    test('preserves account identifiers and type', () => {
        const result = normalizeAccount(emergencyAccount);

        expect(result.accountId).toBe('emergency-4');
        expect(result.resourceId).toBe(4);
        expect(result.accountType).toBe('emergency');
    });

    test('caps visual progress without changing actual progress', () => {
        const result = normalizeAccount({
            ...emergencyAccount,
            amountCents: 200000,
            remainingCents: 0,
            progressPercentage: 133.33,
            goalReached: true
        });

        expect(result.percent).toBe(133.33);
        expect(result.displayPercent).toBe(100);
        expect(result.remaining).toBe(0);
        expect(result.goalReached).toBe(true);
    });

    test('preserves unavailable wishlist financial values', () => {
        const result = normalizeAccount(wishlistAccount);

        expect(result.current).toBeNull();
        expect(result.goal).toBeNull();
        expect(result.remaining).toBeNull();
        expect(result.percent).toBeNull();
        expect(result.displayPercent).toBeNull();
        expect(result.itemCount).toBe(3);
    });

    test('normalizes null accounts safely', () => {
        expect(normalizeAccount(null)).toBeNull();
    });

    test('normalizes account overview totals', () => {
        const result = normalizeAccountsOverview(overview);

        expect(result.totalSavings).toBe(250);
        expect(result.accountCount).toBe(1);
        expect(result.accounts[0].current).toBe(250);
        expect(result.emergencyFund.current).toBe(250);
    });

    test('normalizes an empty account overview', () => {
        const result = normalizeAccountsOverview({
            accountProgress: 0,
            hasEmergencyFund: false,
            additionalAccountsUnlocked: false,
            totalSavingsCents: 0,
            accountCount: 0,
            wishlistCount: 0,
            emergencyFund: null,
            accounts: []
        });

        expect(result.totalSavings).toBe(0);
        expect(result.emergencyFund).toBeNull();
        expect(result.accounts).toEqual([]);
        expect(result.accountProgress).toBe(0);
    });

    test('preserves completed goal eligibility', () => {
        const result = normalizeAccountsOverview({
            ...overview,
            accountProgress: 2,
            additionalAccountsUnlocked: true
        });

        expect(result.accountProgress).toBe(2);
        expect(result.additionalAccountsUnlocked).toBe(true);
    });

    test('retrieves and normalizes account overview', async () => {
        get.mockResolvedValue(overview);

        const result = await getAccountsOverview();

        expect(result.totalSavings).toBe(250);
        expect(result.accounts[0].current).toBe(250);
    });

    test('retrieves and normalizes individual account details', async () => {
        get.mockResolvedValue(emergencyAccount);

        const result = await getAccountDetails('emergency-4');

        expect(result.current).toBe(250);
        expect(result.goal).toBe(1500);
        expect(result.percent).toBe(16.67);
    });

});
