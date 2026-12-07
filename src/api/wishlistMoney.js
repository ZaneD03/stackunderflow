
const MAX_PRICE_CENTS = 100000000000;

export const parseWishlistPrice = (value) => {
    const text = String(value ?? '').trim();

    if (!/^\d+(\.\d{1,2})?$/.test(text)) {
        return null;
    }

    const [whole, fraction = ''] = text.split('.');

    const cents =
        Number(whole) * 100 +
        Number(fraction.padEnd(2, '0'));

    if (
        !Number.isSafeInteger(cents) ||
        cents <= 0 ||
        cents > MAX_PRICE_CENTS
    ) {
        return null;
    }

    return cents;
};

export const formatWishlistPrice = (cents) => {
    if (cents == null) {
        return 'Price not assigned';
    }

    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(cents / 100);
};

export const getWishlistStatistics = (items = []) => {
    const purchased = items.filter(
        item => item.isPurchased
    );

    const remaining = items.filter(
        item => !item.isPurchased
    );

    return {
        totalItems: items.length,

        purchasedCount: purchased.length,

        remainingCount: remaining.length,

        totalPriceCents: items.reduce(
            (sum, item) =>
                sum + (item.priceCents ?? 0),
            0
        ),

        purchasedPriceCents: purchased.reduce(
            (sum, item) =>
                sum + (item.priceCents ?? 0),
            0
        ),

        remainingPriceCents: remaining.reduce(
            (sum, item) =>
                sum + (item.priceCents ?? 0),
            0
        ),

        unpricedCount: remaining.filter(
            item => item.priceCents == null
        ).length
    };
};
