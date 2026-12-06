
import {
    clampProgressPercentage,
    normalizeSavingsValues,
    getSavingsProgressState
} from './savings';

import {
    normalizeAccount,
    normalizeAccountsOverview
} from './accounts';

import {
    normalizeEmergencyFund
} from './emergencyFund';


const baselineFund = {

    emergencyFundId: 4,

    userId: 5,

    name: 'Emergency Savings',

    amountCents: 25000,

    goalNumberCents: 150000,

    remainingCents: 125000,

    progressPercentage: 16.67,

    goalReached: false

};


describe('Savings progress bar calculations', () => {

    test.each([

        [0, 0],

        [16.67, 16.67],

        [50, 50],

        [99.99, 99.99],

        [100, 100],

        [116.67, 100],

        [250, 100],

        [-10, 0],

        [null, null],

        [undefined, null],

        [NaN, null],

        [Infinity, null],

        ['invalid', null]

    ])(
        'normalizes progress %s to %s',
        (input, expected) => {

            expect(
                clampProgressPercentage(input)
            ).toBe(expected);

        }
    );

});


describe('Savings financial normalization', () => {

    test('converts baseline cents to dollars', () => {

        expect(
            normalizeSavingsValues(baselineFund)
        ).toEqual({

            current: 250,

            goal: 1500,

            remaining: 1250,

            percent: 16.67,

            displayPercent: 16.67

        });

    });


    test('handles a zero savings balance', () => {

        const fund = {

            ...baselineFund,

            amountCents: 0,

            remainingCents: 150000,

            progressPercentage: 0

        };

        expect(
            normalizeSavingsValues(fund)
        ).toEqual({

            current: 0,

            goal: 1500,

            remaining: 1500,

            percent: 0,

            displayPercent: 0

        });

    });


    test('handles exact goal completion', () => {

        const fund = {

            ...baselineFund,

            amountCents: 150000,

            remainingCents: 0,

            progressPercentage: 100,

            goalReached: true

        };

        expect(
            normalizeSavingsValues(fund)
        ).toEqual({

            current: 1500,

            goal: 1500,

            remaining: 0,

            percent: 100,

            displayPercent: 100

        });

    });


    test('preserves actual progress above 100 percent', () => {

        const fund = {

            ...baselineFund,

            amountCents: 175000,

            remainingCents: 0,

            progressPercentage: 116.67,

            goalReached: true

        };

        expect(
            normalizeSavingsValues(fund)
        ).toEqual({

            current: 1750,

            goal: 1500,

            remaining: 0,

            percent: 116.67,

            displayPercent: 100

        });

    });


    test('preserves cent-level monetary precision', () => {

        const fund = {

            amountCents: 1,

            goalNumberCents: 3,

            remainingCents: 2,

            progressPercentage: 33.33

        };

        expect(
            normalizeSavingsValues(fund)
        ).toEqual({

            current: 0.01,

            goal: 0.03,

            remaining: 0.02,

            percent: 33.33,

            displayPercent: 33.33

        });

    });


    test('preserves unavailable wishlist financial values', () => {

        const wishlist = {

            amountCents: null,

            goalNumberCents: null,

            remainingCents: null,

            progressPercentage: null

        };

        expect(
            normalizeSavingsValues(wishlist)
        ).toEqual({

            current: null,

            goal: null,

            remaining: null,

            percent: null,

            displayPercent: null

        });

    });


    test('handles a missing savings record', () => {

        expect(
            normalizeSavingsValues(null)
        ).toBeNull();

    });

});


describe('Emergency savings progression states', () => {

    test('returns state 0 when no fund exists', () => {

        expect(
            getSavingsProgressState(null)
        ).toBe(0);

    });


    test('returns state 1 when savings are below goal', () => {

        expect(
            getSavingsProgressState(baselineFund)
        ).toBe(1);

    });


    test('returns state 2 when the goal is reached', () => {

        expect(
            getSavingsProgressState({

                ...baselineFund,

                goalReached: true

            })
        ).toBe(2);

    });


    test('returns state 1 after falling below the goal', () => {

        const fund = {

            ...baselineFund,

            goalReached: true

        };

        expect(
            getSavingsProgressState(fund)
        ).toBe(2);

        fund.goalReached = false;

        expect(
            getSavingsProgressState(fund)
        ).toBe(1);

    });

});


describe('Account normalization consistency', () => {

    test('account and emergency fund financial values match', () => {

        const account =
            normalizeAccount(baselineFund);

        const fund =
            normalizeEmergencyFund(baselineFund);

        expect(account.current)
            .toBe(fund.current);

        expect(account.goal)
            .toBe(fund.goal);

        expect(account.remaining)
            .toBe(fund.remaining);

        expect(account.percent)
            .toBe(fund.percent);

        expect(account.displayPercent)
            .toBe(fund.displayPercent);

    });


    test('emergency fund retains typed account identity', () => {

        const fund =
            normalizeEmergencyFund(baselineFund);

        expect(fund.accountId)
            .toBe('emergency-4');

        expect(fund.accountType)
            .toBe('emergency');

        expect(fund.userId)
            .toBe(5);

        expect(fund.progress)
            .toBe(1);

    });


    test('normalizes an empty accounts overview', () => {

        const overview =
            normalizeAccountsOverview({

                accountProgress: 0,

                totalSavingsCents: 0,

                emergencyFund: null,

                accounts: []

            });

        expect(overview.totalSavings)
            .toBe(0);

        expect(overview.emergencyFund)
            .toBeNull();

        expect(overview.accounts)
            .toEqual([]);

        expect(overview.accountProgress)
            .toBe(0);

    });


    test('overview and individual account values match', () => {

        const account = {

            ...baselineFund,

            accountId: 'emergency-4',

            accountType: 'emergency'

        };

        const overview =
            normalizeAccountsOverview({

                accountProgress: 1,

                totalSavingsCents: 25000,

                emergencyFund: baselineFund,

                accounts: [account]

            });

        expect(overview.totalSavings)
            .toBe(250);

        expect(overview.emergencyFund.current)
            .toBe(overview.accounts[0].current);

        expect(overview.emergencyFund.goal)
            .toBe(overview.accounts[0].goal);

        expect(overview.emergencyFund.percent)
            .toBe(overview.accounts[0].percent);

        expect(overview.emergencyFund.remaining)
            .toBe(overview.accounts[0].remaining);

    });


    test('wishlist accounts retain metadata without fake balances', () => {

        const wishlist =
            normalizeAccount({

                accountId: 'wishlist-7',

                accountType: 'wishlist',

                name: 'Test Wishlist',

                itemCount: 3,

                amountCents: null,

                goalNumberCents: null,

                remainingCents: null,

                progressPercentage: null

            });

        expect(wishlist.accountId)
            .toBe('wishlist-7');

        expect(wishlist.itemCount)
            .toBe(3);

        expect(wishlist.current)
            .toBeNull();

        expect(wishlist.goal)
            .toBeNull();

        expect(wishlist.percent)
            .toBeNull();

    });

});
