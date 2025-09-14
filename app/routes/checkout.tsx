import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { clearCart, getCart } from "~/utils/cart";

export default function Checkout() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [disabled, setDisabled] = useState(false);

  useEffect(() => {
    // からのカートでの直接アクセス時に戻す
    const hasItems = getCart().length > 0;
    if (!hasItems) setDisabled(true);
  }, []);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    clearCart();
    navigate("/orders");
  }

  return (
    <main className="container mx-auto p-4">
      <h1 className="text-xl font-semibold mb-4">お届け先情報</h1>
      <form onSubmit={onSubmit} className="max-w-md space-y-4">
        <label className="block">
          <div className="text-sm text-gray-700 mb-1">お名前</div>
          <input
            className="w-full border rounded p-2"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
        <label className="block">
          <div className="text-sm text-gray-700 mb-1">住所</div>
          <textarea
            className="w-full border rounded p-2"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
          />
        </label>
        <button
          type="submit"
          className="px-4 py-2 bg-blue-600 text-white rounded hover:opacity-90 disabled:opacity-50"
          disabled={disabled}
          title={disabled ? "カートが空です" : undefined}
        >
          注文を確定
        </button>
      </form>
    </main>
  );
}

