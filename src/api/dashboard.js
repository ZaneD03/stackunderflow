// Everything the Dashboard page shows, fetched in parallel.
import { getUser } from './users';
import { getBudgetSummary } from './budget';
import { getEmergencyFundProgress } from './emergencyFund';
import { getWishlistsWithItems } from './wishlists';
import { getTransactions, getMonthlyTotals } from './transactions';

// -> { user, budget, emergencyFund, wishlists, recentTransactions, monthlyTotals }
export async function getDashboardData(userId, options) {
  const [user, budget, emergencyFund, wishlists, transactions, monthlyTotals] = await Promise.all([
    getUser(userId, options),
    getBudgetSummary(userId, options),
    getEmergencyFundProgress(userId, options),
    getWishlistsWithItems(userId, options),
    getTransactions(userId, {}, options),
    getMonthlyTotals(userId, options),
  ]);
  const recentTransactions = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  return { user, budget, emergencyFund, wishlists, recentTransactions, monthlyTotals };
}
