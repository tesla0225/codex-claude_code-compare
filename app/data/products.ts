export type Product = {
  id: string;
  name: string;
  price: number; // in JPY
  description: string;
  image?: string;
};

export const products: Product[] = [
  {
    id: "p-001",
    name: "Tシャツ",
    price: 1980,
    description: "着心地の良いコットン100%の定番Tシャツ。",
  },
  {
    id: "p-002",
    name: "スウェット",
    price: 3980,
    description: "オールシーズン使えるシンプルなスウェット。",
  },
  {
    id: "p-003",
    name: "キャップ",
    price: 1580,
    description: "ベーシックで合わせやすいコットンキャップ。",
  },
  {
    id: "p-004",
    name: "バックパック",
    price: 6980,
    description: "通勤・通学に便利な大容量バックパック。",
  },
];

export function getProduct(id: string): Product | undefined {
  return products.find((p) => p.id === id);
}

export function formatJPY(value: number) {
  return new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" }).format(value);
}

