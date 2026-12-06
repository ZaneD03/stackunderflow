
import { get, post, put, del } from './client';

import { centsToDollars } from './money';

const goalPath = (monthlyGoalId) =>
    `/monthly-goals/${encodeURIComponent(monthlyGoalId)}`;


// Retrieve all monthly goals.

export const getMonthlyGoals = (
    options = {}
) => get(
    '/monthly-goals',
    options
);


// Retrieve an individual monthly goal.

export const getMonthlyGoal = (
    monthlyGoalId,
    options = {}
) => get(
    goalPath(monthlyGoalId),
    options
);


// Create a monthly goal.

export const addMonthlyGoal = (
    goal,
    options = {}
) => post(
    '/monthly-goals',
    goal,
    options
);


// Modify a monthly goal.

export const updateMonthlyGoal = (
    monthlyGoalId,
    changes,
    options = {}
) => put(
    goalPath(monthlyGoalId),
    changes,
    options
);


// Delete a monthly goal.

export const deleteMonthlyGoal = (
    monthlyGoalId,
    options = {}
) => del(
    goalPath(monthlyGoalId),
    options
);


// Normalize monthly goal financial values.

export const normalizeMonthlyGoal = (goal) => {

    if (!goal) {
        return null;
    }

    return {
        ...goal,

        amount: centsToDollars(
            goal.amountCents
        )
    };
};


// Retrieve normalized monthly goals.

export const getMonthlyGoalsDetails = async (
    options = {}
) => {

    const goals = await getMonthlyGoals(
        options
    );

    return goals.map(
        normalizeMonthlyGoal
    );
};


// Retrieve the combined monthly savings target.

export const getMonthlyGoalsSummary = async (
    options = {}
) => {

    const goals = await getMonthlyGoalsDetails(
        options
    );

    const totalAmountCents = goals.reduce(
        (total, goal) =>
            total + goal.amountCents,
        0
    );

    return {
        goals,

        goalCount: goals.length,

        totalAmountCents,

        totalAmount: centsToDollars(
            totalAmountCents
        ),

        hasGoals: goals.length > 0
    };
};
