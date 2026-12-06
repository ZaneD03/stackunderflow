// The database stores every money value as integer cents (amount_cents,
// amount_monthly_cents, goal_number_cents). Pages work in dollars, so use
// these when reading from / sending to the API.

export const centsToDollars = (cents) => (Number(cents) || 0) / 100;

export const dollarsToCents = (dollars) => Math.round((Number(dollars) || 0) * 100);
