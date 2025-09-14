import { useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router";
import { getProduct, formatJPY } from "~/data/products";
import { addToCart } from "~/utils/cart";

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const product = useMemo(() => (id ? getProduct(id) : undefined), [id]);
  const [qty, setQty] = useState(1);

  if (!product) {
    return (
      <main className="container mx-auto p-4">
        <p>商品が見つかりませんでした。</p>
        <Link className="text-blue-600 hover:underline" to="/products">商品一覧へ戻る</Link>
      </main>
    );
  }

  return (
    <main className="container mx-auto p-4">
      <button className="text-sm text-blue-600 hover:underline" onClick={() => navigate(-1)}>
        ← 戻る
      </button>
      <h1 className="text-2xl font-semibold mt-2">{product.name}</h1>
      <p className="text-gray-600 mt-2">{product.description}</p>
      <div className="mt-4 flex items-center gap-4">
        <span className="text-xl font-bold">{formatJPY(product.price)}</span>
        <label className="text-sm text-gray-600">
          数量:
          <input
            className="ml-2 w-16 border rounded p-1"
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
          />
        </label>
      </div>
      <div className="mt-6 flex gap-3">
        <button
          className="px-4 py-2 bg-blue-600 text-white rounded hover:opacity-90"
          onClick={() => addToCart(product.id, qty)}
        >
          カートに追加
        </button>
        <Link
          to="/cart"
          className="px-4 py-2 border rounded hover:bg-gray-50"
          onClick={() => addToCart(product.id, qty)}
        >
          今すぐ購入（カートへ）
        </Link>
      </div>
    </main>
  );
}

