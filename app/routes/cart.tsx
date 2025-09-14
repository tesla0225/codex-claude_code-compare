import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { products, formatJPY } from "~/data/products";
import { getCart, removeFromCart, updateQty } from "~/utils/cart";

type UIItem = {
  id: string;
  name: string;
  price: number;
  qty: number;
};

export default function Cart() {
  const [items, setItems] = useState<UIItem[]>([]);

  useEffect(() => {
    const c = getCart();
    const mapped: UIItem[] = c
      .map((ci) => {
        const p = products.find((p) => p.id === ci.id);
        if (!p) return undefined;
        return { id: p.id, name: p.name, price: p.price, qty: ci.qty };
      })
      .filter(Boolean) as UIItem[];
    setItems(mapped);
  }, []);

  const total = useMemo(
    () => items.reduce((sum, it) => sum + it.price * it.qty, 0),
    [items]
  );

  function onChangeQty(id: string, qty: number) {
    updateQty(id, qty);
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, qty } : it)));
  }

  function onRemove(id: string) {
    removeFromCart(id);
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  return (
    <main className="container mx-auto p-4">
      <h1 className="text-xl font-semibold mb-4">カート</h1>
      {items.length === 0 ? (
        <div className="text-gray-600">
          カートは空です。<Link className="text-blue-600 hover:underline ml-2" to="/products">商品を見る</Link>
        </div>
      ) : (
        <div className="space-y-4">
          <ul className="space-y-3">
            {items.map((it) => (
              <li key={it.id} className="border rounded p-3 flex items-center gap-4 justify-between">
                <div className="min-w-0">
                  <div className="font-medium truncate">{it.name}</div>
                  <div className="text-sm text-gray-600">{formatJPY(it.price)}</div>
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-sm text-gray-600">
                    数量:
                    <input
                      className="ml-2 w-16 border rounded p-1"
                      type="number"
                      min={1}
                      value={it.qty}
                      onChange={(e) => onChangeQty(it.id, Math.max(1, Number(e.target.value) || 1))}
                    />
                  </label>
                  <button className="text-red-600 hover:underline" onClick={() => onRemove(it.id)}>
                    削除
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t pt-4">
            <div className="text-lg font-semibold">合計: {formatJPY(total)}</div>
            <Link
              to="/checkout"
              className="px-4 py-2 bg-blue-600 text-white rounded hover:opacity-90"
            >
              レジに進む
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}

