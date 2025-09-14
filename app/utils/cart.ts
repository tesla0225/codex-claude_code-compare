import type { Product } from "~/data/products";

export type CartItem = {
  id: Product["id"];
  qty: number;
};

const STORAGE_KEY = "ec_mock_cart";

function isBrowser() {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

export function getCart(): CartItem[] {
  if (!isBrowser()) return [];
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setCart(items: CartItem[]) {
  if (!isBrowser()) return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function addToCart(id: Product["id"], qty = 1) {
  const items = getCart();
  const i = items.findIndex((x) => x.id === id);
  if (i >= 0) items[i].qty += qty;
  else items.push({ id, qty });
  setCart(items);
}

export function removeFromCart(id: Product["id"]) {
  const items = getCart().filter((x) => x.id !== id);
  setCart(items);
}

export function updateQty(id: Product["id"], qty: number) {
  const items = getCart();
  const i = items.findIndex((x) => x.id === id);
  if (i >= 0) {
    items[i].qty = Math.max(1, qty);
    setCart(items);
  }
}

export function clearCart() {
  setCart([]);
}

