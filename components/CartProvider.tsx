"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { Product } from "@/types";
import {
  getDeliveryCountry,
  isValidPostalCode,
  normalizePostalCode,
  normalizePostalCodeInput,
} from "@/lib/postal-address";
import {
  ORDER_NOTE_MAX_LENGTH,
  readCartNote,
  saveCartNote,
} from "@/lib/cart-note";
import { readCheckoutDraft } from "@/lib/payment-attempt";
import {
  getProductQuantityRules,
  normalizeProductQuantity,
  type MinimumQuantity,
  type QuantityStep,
} from "@/lib/product-quantity";

export type { QuantityStep } from "@/lib/product-quantity";

export type CartProduct = Product & {
  itemCode?: string;
  subject?: string;
};

export interface CartItem {
  slug: string;
  itemCode: string;
  printName?: string;
  subject: string;
  name: string;
  price: number;
  mrp?: number;
  image: string;
  emoji: string;
  quantity: number;
  minimumQuantity: MinimumQuantity;
  quantityStep: QuantityStep;
}

interface CartState {
  items: CartItem[];
}

type CartAction =
  | {
      type: "ADD";
      product: CartProduct;
      quantity: number;
    }
  | {
      type: "REMOVE";
      slug: string;
    }
  | {
      type: "SET_QTY";
      slug: string;
      quantity: number;
    }
  | {
      type: "CLEAR";
    }
  | {
      type: "HYDRATE";
      items: CartItem[];
    };

/**
 * New storage key prevents previously stored cart items—which did not
 * contain the Subject field—from continuing to use the wrong step.
 */
const STORAGE_KEY = "beyond-invitation-cart-v2";
const PINCODE_STORAGE_KEY = "beyond-invitation-delivery-pincode";
const DESTINATION_STORAGE_KEY = "beyond-invitation-delivery-destination";
const SHIPPING_STORAGE_KEY = "beyond-invitation-shipping-selection";

function isStoredCartItem(item: unknown): item is CartItem {
  if (!item || typeof item !== "object") return false;
  const candidate = item as Partial<CartItem>;
  return (
    typeof candidate.slug === "string" &&
    Boolean(candidate.slug) &&
    typeof candidate.name === "string" &&
    typeof candidate.price === "number" &&
    Number.isFinite(candidate.price) &&
    candidate.price > 0 &&
    (candidate.subject === undefined || typeof candidate.subject === "string")
  );
}

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "ADD": {
      const subject = action.product.subject ?? "";
      const quantityRules = getProductQuantityRules(action.product);
      const quantityToAdd = normalizeProductQuantity(
        action.quantity,
        action.product,
      );

      const existingItem = state.items.find(
        (item) => item.slug === action.product.slug,
      );

      if (existingItem) {
        return {
          items: state.items.map((item) =>
            item.slug === action.product.slug
              ? {
                  ...item,
                  price: action.product.price,
                  mrp: action.product.mrp,
                  itemCode: action.product.itemCode ?? item.itemCode,
                  printName: action.product.printName ?? "",
                  name: action.product.name,
                  subject: action.product.subject ?? item.subject,
                  minimumQuantity: quantityRules.minimum,
                  quantityStep: quantityRules.step,
                  quantity:
                    normalizeProductQuantity(item.quantity, action.product) +
                    quantityToAdd,
                }
              : item,
          ),
        };
      }

      return {
        items: [
          ...state.items,
          {
            slug: action.product.slug,
            itemCode: action.product.itemCode ?? "",
            printName: action.product.printName ?? "",
            subject,
            name: action.product.name,
            price: action.product.price,
            mrp: action.product.mrp,
            image: action.product.images[0] ?? "",
            emoji: action.product.emoji,
            quantity: quantityToAdd,
            minimumQuantity: quantityRules.minimum,
            quantityStep: quantityRules.step,
          },
        ],
      };
    }

    case "REMOVE": {
      return {
        items: state.items.filter((item) => item.slug !== action.slug),
      };
    }

    case "SET_QTY": {
      return {
        items: state.items.map((item) =>
          item.slug === action.slug
            ? {
                ...item,
                quantity: normalizeProductQuantity(action.quantity, item),
              }
            : item,
        ),
      };
    }

    case "CLEAR": {
      return {
        items: [],
      };
    }

    case "HYDRATE": {
      return {
        items: action.items.map((item) => {
          const subject = item.subject ?? "";
          const quantityRules = getProductQuantityRules({
            ...item,
            subject,
          });

          return {
            ...item,
            itemCode: item.itemCode ?? "",
            printName: item.printName ?? "",
            subject,
            quantity: normalizeProductQuantity(Number(item.quantity), {
              ...item,
              subject,
            }),
            minimumQuantity: quantityRules.minimum,

            /**
             * Always calculate it again from Subject.
             * Do not trust an older stored quantityStep.
             */
            quantityStep: quantityRules.step,
          };
        }),
      };
    }

    default: {
      return state;
    }
  }
}

interface CartContextValue {
  items: CartItem[];
  ready: boolean;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  isCheckoutOpen: boolean;
  openCheckout: () => void;
  closeCheckout: () => void;
  orderNote: string;
  setOrderNote: (note: string) => void;
  deliveryPincode: string;
  deliveryCountry: string;
  deliveryDestinationSet: boolean;
  setDeliveryPincode: (pincode: string, country?: string) => void;
  setDeliveryCountry: (country: string) => void;
  setDeliveryDestination: (country: string, pincode: string) => void;

  addItem: (
    product: CartProduct,
    quantity?: number,
    options?: { openCart?: boolean },
  ) => void;

  removeItem: (slug: string) => void;

  setQuantity: (slug: string, quantity: number) => void;

  clearCart: () => void;

  totalItems: number;

  totalPrice: number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, {
    items: [],
  });

  const [ready, setReady] = useState(false);
  const hydrationStarted = useRef(false);
  const cartEdited = useRef(false);
  const noteEdited = useRef(false);
  const [isCartOpen, setCartOpen] = useState(false);
  const [isCheckoutOpen, setCheckoutOpen] = useState(false);
  const [orderNote, setNote] = useState("");
  const openCart = useCallback(() => {
    setCheckoutOpen(false);
    setCartOpen(true);
  }, []);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const openCheckout = useCallback(() => {
    setCartOpen(false);
    setCheckoutOpen(true);
  }, []);
  const closeCheckout = useCallback(() => setCheckoutOpen(false), []);
  const setOrderNote = useCallback((note: string) => {
    noteEdited.current = true;
    const next = note.slice(0, ORDER_NOTE_MAX_LENGTH);
    setNote(next);
    // Save synchronously so navigating or reloading immediately keeps the edit.
    saveCartNote(next);
  }, []);
  const [destination, setDestination] = useState({
    country: "IN",
    pincode: "",
    selected: false,
  });
  const deliveryPincode = destination.pincode;
  const deliveryCountry = destination.country;
  const [pincodeHydrated, setPincodeHydrated] = useState(false);
  const pincodeEdited = useRef(false);
  const setDeliveryPincode = useCallback(
    (pincode: string, country?: string) => {
      pincodeEdited.current = true;
      setDestination((current) => {
        const code =
          getDeliveryCountry(country ?? current.country)?.code ??
          current.country;
        return {
          country: code,
          pincode: normalizePostalCodeInput(pincode, code),
          selected: true,
        };
      });
    },
    [],
  );
  const setDeliveryCountry = useCallback((country: string) => {
    const code = getDeliveryCountry(country)?.code;
    if (!code) return;
    pincodeEdited.current = true;
    setDestination((current) => ({
      country: code,
      pincode: current.country === code ? current.pincode : "",
      selected: true,
    }));
  }, []);
  const setDeliveryDestination = useCallback(
    (country: string, pincode: string) => {
      const code = getDeliveryCountry(country)?.code;
      if (!code) return;
      pincodeEdited.current = true;
      setDestination({
        country: code,
        pincode: normalizePostalCode(pincode, code),
        selected: true,
      });
    },
    [],
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DESTINATION_STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) : null;
      const country = getDeliveryCountry(saved?.country);
      const legacy = localStorage.getItem(PINCODE_STORAGE_KEY);
      if (!pincodeEdited.current) {
        if (
          country &&
          typeof saved?.pincode === "string" &&
          isValidPostalCode(saved.pincode, country.code)
        ) {
          setDestination({
            country: country.code,
            pincode: normalizePostalCode(saved.pincode, country.code),
            selected: true,
          });
        } else if (!raw && legacy && isValidPostalCode(legacy, "IN")) {
          setDestination({ country: "IN", pincode: legacy, selected: true });
        }
      }
      // Retire saved Quick selections; storefront checkout now uses standard delivery.
      localStorage.removeItem(SHIPPING_STORAGE_KEY);
    } catch {
      // The current session still remembers the pincode when storage is unavailable.
    }
    setPincodeHydrated(true);
  }, []);

  useEffect(() => {
    if (!pincodeHydrated) return;
    try {
      if (
        destination.selected &&
        isValidPostalCode(deliveryPincode, deliveryCountry)
      ) {
        localStorage.setItem(
          DESTINATION_STORAGE_KEY,
          JSON.stringify({
            country: deliveryCountry,
            pincode: normalizePostalCode(deliveryPincode, deliveryCountry),
          }),
        );
      } else {
        localStorage.removeItem(DESTINATION_STORAGE_KEY);
      }
      localStorage.removeItem(PINCODE_STORAGE_KEY);
    } catch {
      // Storage may be unavailable in private browsing.
    }
  }, [deliveryPincode, deliveryCountry, destination.selected, pincodeHydrated]);

  useEffect(() => {
    if (hydrationStarted.current) return;
    hydrationStarted.current = true;
    try {
      const parsedCart = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "null",
      );
      if (!cartEdited.current && Array.isArray(parsedCart)) {
        dispatch({
          type: "HYDRATE",
          items: parsedCart.filter(isStoredCartItem),
        });
      }
    } catch {
      // Ignore invalid or unavailable localStorage.
    }
    if (!noteEdited.current) {
      const note = (readCartNote() ?? readCheckoutDraft()?.notes ?? "").slice(
        0,
        ORDER_NOTE_MAX_LENGTH,
      );
      setNote(note);
      saveCartNote(note);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
    } catch {
      // Ignore quota or private-mode errors.
    }
  }, [state.items, ready]);

  const addItem = useCallback(
    (
      product: CartProduct,
      quantity?: number,
      options?: { openCart?: boolean },
    ) => {
      if (!Number.isFinite(product.price) || product.price <= 0) return;
      cartEdited.current = true;
      dispatch({
        type: "ADD",
        product,
        quantity: quantity ?? getProductQuantityRules(product).minimum,
      });
      if (options?.openCart !== false) openCart();
    },
    [openCart],
  );

  const removeItem = useCallback((slug: string) => {
    cartEdited.current = true;
    dispatch({ type: "REMOVE", slug });
  }, []);

  const setQuantity = useCallback((slug: string, quantity: number) => {
    cartEdited.current = true;
    dispatch({ type: "SET_QTY", slug, quantity });
  }, []);

  const clearCart = useCallback(() => {
    cartEdited.current = true;
    dispatch({ type: "CLEAR" });
    setOrderNote("");
  }, [setOrderNote]);

  const totalItems = state.items.reduce((sum, item) => sum + item.quantity, 0);

  const totalPrice = state.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  const value: CartContextValue = {
    items: state.items,
    ready,
    isCartOpen,
    openCart,
    closeCart,
    isCheckoutOpen,
    openCheckout,
    closeCheckout,
    orderNote,
    setOrderNote,
    deliveryPincode,
    deliveryCountry,
    deliveryDestinationSet: destination.selected,
    setDeliveryPincode,
    setDeliveryCountry,
    setDeliveryDestination,
    addItem,
    removeItem,
    setQuantity,
    clearCart,

    totalItems,

    totalPrice,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside <CartProvider>");
  }

  return context;
}
