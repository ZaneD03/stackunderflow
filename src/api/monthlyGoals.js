// Monthly_Goals table: monthly_goal_id, user_id, amount_cents.
// How much the user aims to save each month (Budget / Dashboard).
// NOTE: these endpoints are not in the backend yet.
import { get, post, put, del } from './client';

export const getMonthlyGoals = (userId, options) => get(`/users/${userId}/monthly-goals`, options);

// { amountCents }
export const addMonthlyGoal = (userId, goal, options) => post(`/users/${userId}/monthly-goals`, goal, options);

export const updateMonthlyGoal = (monthlyGoalId, changes, options) =>
  put(`/monthly-goals/${monthlyGoalId}`, changes, options);

export const deleteMonthlyGoal = (monthlyGoalId, options) => del(`/monthly-goals/${monthlyGoalId}`, options);
