import { Link } from "react-router";
import { products, formatJPY } from "~/data/products";
import { addToCart } from "~/utils/cart";

export default function Products() {
  return (
    <main className="container mx-auto p-4">
      <h1 className="text-xl font-semibold mb-4">商品一覧</h1>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <li key={p.id} className="border rounded-md p-4 flex flex-col gap-2">
            <Link to={`/products/${p.id}`} className="text-blue-600 hover:underline">
              <span className="text-lg font-medium">{p.name}</span>
            </Link>
            <p className="text-gray-600 text-sm">{p.description}</p>
            <div className="mt-auto flex items-center justify-between">
              <span className="font-semibold">{formatJPY(p.price)}</span>
              <button
                className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:opacity-90"
                onClick={() => addToCart(p.id, 1)}
              >
                カートに追加
              </button>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}

