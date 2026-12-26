import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { MAX_QUANTITY, cartTotals, type CartLine } from "@/lib/orders";

export interface CartRestaurant {
  id: string;
  name: string;
  deliveryFeePaise: number;
}

interface CartState {
  restaurant: CartRestaurant | null;
  lines: CartLine[];
}

interface CartContextValue extends CartState {
  ready: boolean;
  totals: ReturnType<typeof cartTotals>;
  /** Returns true when adding replaced a cart from another restaurant. */
  addItem: (restaurant: CartRestaurant, item: Omit<CartLine, "quantity">) => boolean;
  setQuantity: (menuItemId: string, quantity: number) => void;
  clear: () => void;
}

const STORAGE_KEY = "foodaby-cart-inr-v1";
const EMPTY: CartState = { restaurant: null, lines: [] };
const CartContext = createContext<CartContextValue | null>(null);

function readStored(): CartState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as CartState;
    if (!parsed || !Array.isArray(parsed.lines)) return EMPTY;
    return parsed;
  } catch {
    return EMPTY;
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CartState>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setState(readStored());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, ready]);

  const addItem = useCallback<CartContextValue["addItem"]>(
    (restaurant, item) => {
      const replaced =
        state.restaurant !== null &&
        state.restaurant.id !== restaurant.id &&
        state.lines.length > 0;
      setState((prev) => {
        const sameRestaurant = prev.restaurant?.id === restaurant.id;
        const lines = sameRestaurant ? prev.lines : [];
        const existing = lines.find((line) => line.menuItemId === item.menuItemId);
        const nextLines = existing
          ? lines.map((line) =>
              line.menuItemId === item.menuItemId
                ? { ...line, quantity: Math.min(MAX_QUANTITY, line.quantity + 1) }
                : line,
            )
          : [...lines, { ...item, quantity: 1 }];
        return { restaurant, lines: nextLines };
      });
      return replaced;
    },
    [state.restaurant, state.lines.length],
  );

  const setQuantity = useCallback((menuItemId: string, quantity: number) => {
    setState((prev) => {
      const lines =
        quantity <= 0
          ? prev.lines.filter((line) => line.menuItemId !== menuItemId)
          : prev.lines.map((line) =>
              line.menuItemId === menuItemId
                ? { ...line, quantity: Math.min(MAX_QUANTITY, quantity) }
                : line,
            );
      return { restaurant: lines.length === 0 ? null : prev.restaurant, lines };
    });
  }, []);

  const clear = useCallback(() => setState(EMPTY), []);

  const value = useMemo<CartContextValue>(
    () => ({
      ...state,
      ready,
      totals: cartTotals(state.lines, state.restaurant?.deliveryFeePaise ?? 0),
      addItem,
      setQuantity,
      clear,
    }),
    [state, ready, addItem, setQuantity, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
