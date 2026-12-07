export type ShoppingCartEntry = { slug: string; quantity: number };

export type ShoppingSnapshot = {
  cart: ShoppingCartEntry[];
  wishlist: string[];
};

export type ShoppingChange = {
  kind:
    | "cart_present"
    | "cart_added"
    | "cart_removed"
    | "cart_quantity"
    | "wishlist_present"
    | "wishlist_added"
    | "wishlist_removed";
  slug: string;
  quantity: number;
  previousQuantity: number;
};

export type ShoppingProduct = {
  slug: string;
  name: string;
  itemCode: string;
  image: string | null;
  price: number | null;
  available: boolean;
};

export type ShoppingSession = {
  id: string;
  visitorLabel: string;
  userId: string | null;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  phoneSource: "enquiry" | "account" | "checkout" | null;
  cart: (ShoppingProduct & { quantity: number })[];
  wishlist: ShoppingProduct[];
  createdAt: string;
  updatedAt: string;
};

export type ShoppingEvent = {
  id: string;
  createdAt: string;
  changes: (ShoppingChange & { name: string })[];
};

export type ShoppingActivityPage = {
  sessions: ShoppingSession[];
  nextCursor: string | null;
};

export type ShoppingHistoryPage = {
  events: ShoppingEvent[];
  nextCursor: string | null;
};

export const SHOPPING_ACTIVITY_ENDPOINT = "/api/shopping-activity";
export const SHOPPING_ACTIVITY_IDENTITY_HEADER = "x-shopping-user";
export const SHOPPING_ACTIVITY_MAX_ITEMS = 500;
