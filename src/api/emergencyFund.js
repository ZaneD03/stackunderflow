// Emergency_Funds table: emergency_fund_id, user_id, amount_cents, goal_number_cents.
// Used by: Accounts + Account pages, AccountHeader (goal/current/remaining,
// progress bar), Dashboard ("Emergency Savings" card).
// NOTE: these endpoints are not in the backend yet.
import { get, post, put } from './client';
import { centsToDollars } from './money';

// -> { emergencyFundId, userId, amountCents, goalNumberCents }, or 404 if none yet.
export const getEmergencyFund = (userId, options) => get(`/users/${userId}/emergency-fund`, options);

// { goalNumberCents, amountCents? }  (first-time setup from the Budget page)
export const createEmergencyFund = (userId, fund, options) =>
  post(`/users/${userId}/emergency-fund`, fund, options);

// { amountCents?, goalNumberCents? }  (deposit, or raise the goal after reaching it)
export const updateEmergencyFund = (userId, changes, options) =>
  put(`/users/${userId}/emergency-fund`, changes, options);

// Works out the "accountProgress" value the Accounts and Dashboard pages switch on:
//   0 = no emergency fund yet, 1 = goal in progress, 2 = goal reached.
// -> { progress, fund, current, goal, remaining, percent }  (dollars)
export async function getEmergencyFundProgress(userId, options) {
  let fund;
  try {
    fund = await getEmergencyFund(userId, options);
  } catch (err) {
    if (err.status === 404) {
      return { progress: 0, fund: null, current: 0, goal: 0, remaining: 0, percent: 0 };
    }
    throw err;
  }
  const current = centsToDollars(fund.amountCents);
  const goal = centsToDollars(fund.goalNumberCents);
  return {
    progress: current >= goal ? 2 : 1,
    fund,
    current,
    goal,
    remaining: Math.max(goal - current, 0),
    percent: goal > 0 ? Math.min((current / goal) * 100, 100) : 0,
  };
}
