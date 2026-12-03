
import { centsToDollars } from './money';


// Restrict visual progress bars to the range 0–100.

export const clampProgressPercentage = (percentage) => {

    if (percentage == null) {
        return null;
    }

    const value = Number(percentage);

    if (!Number.isFinite(value)) {
        return null;
    }

    return Math.min(
        100,
        Math.max(0, value)
    );

};


// Preserve unavailable financial values as null.

const normalizeMoney = (amountCents) => {

    if (amountCents == null) {
        return null;
    }

    return centsToDollars(amountCents);

};


// Normalize financial values returned by the backend.
//
// Backend values remain authoritative.
// This function performs presentation conversions only.

export const normalizeSavingsValues = (account) => {

    if (!account) {
        return null;
    }

    const rawPercentage =
        account.progressPercentage;

    const percentage =
        rawPercentage == null
            ? null
            : Number(rawPercentage);

    const percent =
        percentage != null &&
        Number.isFinite(percentage)
            ? percentage
            : null;

    return {

        current: normalizeMoney(
            account.amountCents
        ),

        goal: normalizeMoney(
            account.goalNumberCents
        ),

        remaining: normalizeMoney(
            account.remainingCents
        ),

        percent,

        displayPercent:
            clampProgressPercentage(percent)

    };

};


// Determine emergency savings progression.

export const getSavingsProgressState = (fund) => {

    if (!fund) {
        return 0;
    }

    return fund.goalReached === true
        ? 2
        : 1;

};
