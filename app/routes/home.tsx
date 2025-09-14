import type { Route } from "./+types/home";
import { Link } from "react-router";
import { products, formatJPY } from "~/data/products";
import { addToCart } from "~/utils/cart";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "EC Mock | ホーム" },
    { name: "description", content: "シンプルなECデモ。人気商品や新着アイテムをチェック。" },
  ];
}

export default function Home() {
  const featured = products.slice(0, 4);
  return (
    <main>
      {/* Hero */}
      <section className="border-b bg-gray-50">
        <div className="container mx-auto p-6 md:p-10">
          <h1 className="text-3xl md:text-4xl font-bold">EC Mockへようこそ</h1>
          <p className="mt-3 text-gray-700">定番アイテムを手軽にショッピング。まずは人気商品からチェック。</p>
          <div className="mt-6 flex gap-3">
            <Link to="/products" className="px-5 py-2 bg-blue-600 text-white rounded hover:opacity-90">商品を見る</Link>
            <Link to="/cart" className="px-5 py-2 border rounded hover:bg-gray-100">カートへ</Link>
          </div>
        </div>
      </section>

      {/* Featured */}
      <section className="container mx-auto p-6 md:p-10">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-semibold">注目の商品</h2>
          <Link to="/products" className="text-blue-600 hover:underline text-sm">もっと見る →</Link>
        </div>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((p) => (
            <li key={p.id} className="border rounded-md p-4 flex flex-col gap-2">
              <Link to={`/products/${p.id}`} className="text-lg font-medium hover:underline">
                {p.name}
              </Link>
              <p className="text-gray-600 text-sm line-clamp-2">{p.description}</p>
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
      </section>
    </main>
  );
}
