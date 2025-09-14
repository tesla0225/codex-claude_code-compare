import { Link } from "react-router";

export default function Orders() {
  return (
    <main className="container mx-auto p-4">
      <h1 className="text-xl font-semibold mb-3">ご注文ありがとうございます！</h1>
      <p className="text-gray-700 mb-6">注文が確定しました。確認メールをお送りしました。</p>
      <div className="flex gap-3">
        <Link to="/products" className="px-4 py-2 border rounded hover:bg-gray-50">
          商品を探す
        </Link>
        <Link to="/" className="px-4 py-2 border rounded hover:bg-gray-50">
          ホームに戻る
        </Link>
      </div>
    </main>
  );
}

