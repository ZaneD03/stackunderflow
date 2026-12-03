
import { get } from './client';

import { centsToDollars } from './money';

import {
    normalizeSavingsValues
} from './savings';


// Retrieve the authenticated user's accounts.

export const getAccounts = (
    options = {}
) => get(
    '/accounts',
    options
);


// Retrieve an individual account.

export const getAccount = (
    accountId,
    options = {}
) => get(
    `/accounts/${encodeURIComponent(accountId)}`,
    options
);


// Normalize account financial information.

export const normalizeAccount = (account) => {

    if (!account) {
        return null;
    }

    return {

        ...account,

        ...normalizeSavingsValues(account)

    };

};


// Normalize the accounts overview.

export const normalizeAccountsOverview = (
    overview
) => ({

    ...overview,

    totalSavings: centsToDollars(
        overview.totalSavingsCents
    ),

    emergencyFund: normalizeAccount(
        overview.emergencyFund
    ),

    accounts: (overview.accounts ?? [])
        .map(normalizeAccount)

});


// Retrieve and normalize the accounts overview.

export const getAccountsOverview = async (
    options = {}
) => {

    const response = await getAccounts(
        options
    );

    return normalizeAccountsOverview(
        response
    );

};


// Retrieve and normalize an individual account.

export const getAccountDetails = async (
    accountId,
    options = {}
) => {

    const response = await getAccount(
        accountId,
        options
    );

    return normalizeAccount(
        response
    );

};
