
import {
    get,
    post,
    put
} from './client';

import {
    normalizeSavingsValues,
    getSavingsProgressState
} from './savings';


// Retrieve the authenticated user's emergency fund.

export const getEmergencyFund = (
    options = {}
) => get(
    '/emergency-fund',
    options
);


// Create an emergency fund.

export const createEmergencyFund = (
    goalNumberCents,
    amountCents = 0,
    options = {}
) => post(

    '/emergency-fund',

    {
        goalNumberCents,
        amountCents
    },

    options

);


// Update the emergency savings goal.

export const updateEmergencyFundGoal = (
    goalNumberCents,
    options = {}
) => put(

    '/emergency-fund/goal',

    {
        goalNumberCents
    },

    options

);


// Deposit funds.

export const depositEmergencyFund = (
    amountCents,
    options = {}
) => post(

    '/emergency-fund/deposit',

    {
        amountCents
    },

    options

);


// Withdraw funds.

export const withdrawEmergencyFund = (
    amountCents,
    options = {}
) => post(

    '/emergency-fund/withdraw',

    {
        amountCents
    },

    options

);


// Normalize emergency savings information.

export const normalizeEmergencyFund = (fund) => {

    if (!fund) {
        return null;
    }

    return {

        ...fund,

        accountId:
            `emergency-${fund.emergencyFundId}`,

        accountType: 'emergency',

        ...normalizeSavingsValues(fund),

        progress: getSavingsProgressState(fund)

    };

};


// Retrieve emergency savings progress.

export const getEmergencyFundProgress = async (
    options = {}
) => {

    try {

        const response =
            await getEmergencyFund(options);

        const fund =
            normalizeEmergencyFund(response);

        return {

            progress: fund.progress,

            fund,

            current: fund.current,

            goal: fund.goal,

            remaining: fund.remaining,

            percent: fund.percent,

            displayPercent: fund.displayPercent,

            goalReached: fund.goalReached

        };

    }
    catch (error) {

        if (error.status === 404) {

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

        throw error;

    }

};
