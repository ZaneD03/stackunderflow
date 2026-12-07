
import { get, post, put, del } from './client';

const wishlistPath = (wishlistId) =>
    `/wishlists/${encodeURIComponent(wishlistId)}`;

const itemPath = (wishlistId, itemId) =>
    `${wishlistPath(wishlistId)}/items/${encodeURIComponent(itemId)}`;


// ==========================================
// WISHLIST OPERATIONS
// ==========================================

// Retrieve the authenticated user's wishlists.

export const getWishlists = (
    options = {}
) => get(
    '/wishlists',
    options
);


// Retrieve a wishlist and its items.

export const getWishlist = (
    wishlistId,
    options = {}
) => get(
    wishlistPath(wishlistId),
    options
);


// Create a wishlist.

export const createWishlist = (
    wishlist,
    options = {}
) => post(
    '/wishlists',
    wishlist,
    options
);


// Rename a wishlist.

export const updateWishlist = (
    wishlistId,
    changes,
    options = {}
) => put(
    wishlistPath(wishlistId),
    changes,
    options
);


// Delete a wishlist.

export const deleteWishlist = (
    wishlistId,
    options = {}
) => del(
    wishlistPath(wishlistId),
    options
);


// ==========================================
// WISHLIST ITEM OPERATIONS
// ==========================================

// Retrieve all items.

export const getWishlistItems = (
    wishlistId,
    options = {}
) => get(
    `${wishlistPath(wishlistId)}/items`,
    options
);


// Retrieve an individual item.

export const getWishlistItem = (
    wishlistId,
    itemId,
    options = {}
) => get(
    itemPath(wishlistId, itemId),
    options
);


// Add an item.

export const addWishlistItem = (
    wishlistId,
    item,
    options = {}
) => post(
    `${wishlistPath(wishlistId)}/items`,
    item,
    options
);


// Modify an item.

export const updateWishlistItem = (
    wishlistId,
    itemId,
    changes,
    options = {}
) => put(
    itemPath(wishlistId, itemId),
    changes,
    options
);


// Delete an item.

export const deleteWishlistItem = (
    wishlistId,
    itemId,
    options = {}
) => del(
    itemPath(wishlistId, itemId),
    options
);

// Record a wishlist item purchase.
// The backend automatically creates the associated transaction.
export const purchaseWishlistItem = (
    wishlistId,
    itemId,
    options = {}
) => post(
    `${itemPath(wishlistId, itemId)}/purchase`,
    {},
    options
);


// ==========================================
// RESPONSE NORMALIZATION
// ==========================================

export const normalizeWishlist = (wishlist) => {

    if (!wishlist) {
        return null;
    }

    const items = Array.isArray(wishlist.items)
    ? [...wishlist.items].sort((a, b) => {
        const priceA =
            a.priceCents ?? Number.POSITIVE_INFINITY;

        const priceB =
            b.priceCents ?? Number.POSITIVE_INFINITY;

        if (priceA !== priceB) {
            return priceA < priceB ? -1 : 1;
        }

        return a.name.localeCompare(b.name);
    })
    : [];

    return {
        ...wishlist,

        accountId:
            wishlist.accountId ??
            `wishlist-${wishlist.wishlistId}`,

        accountType: 'wishlist',

        items,

        itemCount:
            wishlist.itemCount ?? items.length,

        numItems:
            wishlist.itemCount ?? items.length
    };
};


// Retrieve normalized wishlist details.

export const getWishlistDetails = async (
    wishlistId,
    options = {}
) => {

    const response = await getWishlist(
        wishlistId,
        options
    );

    return normalizeWishlist(response);
};


// Retrieve all wishlists with their items.

export async function getWishlistsWithItems(
    options = {}
) {

    const wishlists = await getWishlists(options);

    return Promise.all(
        wishlists.map(wishlist =>
            getWishlistDetails(
                wishlist.wishlistId,
                options
            )
        )
    );
}
