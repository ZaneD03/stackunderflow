// Wishlists (wishlist_id, user_id, name) and Wishlist_Items
// (wishlist_item_id, wishlist_id, name, link) tables.
// Used by: Accounts page + AccountNode (name, number of items),
// Account page (/account/:accountId), Dashboard ("Your Accounts").
// NOTE: these endpoints are not in the backend yet.
import { get, post, put, del } from './client';

// ---- Wishlists ----
export const getWishlists = (userId, options) => get(`/users/${userId}/wishlists`, options);

// -> the wishlist, or a 404 ApiError (Account page should then navigate back to /accounts)
export const getWishlist = (wishlistId, options) => get(`/wishlists/${wishlistId}`, options);

// { name }
export const createWishlist = (userId, wishlist, options) =>
  post(`/users/${userId}/wishlists`, wishlist, options);

export const updateWishlist = (wishlistId, changes, options) => put(`/wishlists/${wishlistId}`, changes, options);

export const deleteWishlist = (wishlistId, options) => del(`/wishlists/${wishlistId}`, options);

// ---- Items ----
export const getWishlistItems = (wishlistId, options) => get(`/wishlists/${wishlistId}/items`, options);

// { name, link }
export const addWishlistItem = (wishlistId, item, options) =>
  post(`/wishlists/${wishlistId}/items`, item, options);

export const updateWishlistItem = (itemId, changes, options) => put(`/wishlist-items/${itemId}`, changes, options);

export const deleteWishlistItem = (itemId, options) => del(`/wishlist-items/${itemId}`, options);

// Wishlists with their items and item count, for AccountNode cards:
// -> [{ wishlistId, userId, name, items, numItems }]
export async function getWishlistsWithItems(userId, options) {
  const wishlists = await getWishlists(userId, options);
  return Promise.all(
    wishlists.map(async (wishlist) => {
      const items = await getWishlistItems(wishlist.wishlistId, options);
      return { ...wishlist, items, numItems: items.length };
    })
  );
}
