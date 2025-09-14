# products ルート シミュレーション（productionレベル想定）

## 概要
- 商品一覧と商品詳細の振る舞いを production 想定で整理。
- 本実装はクライアント内データ（`app/data/products.ts`）を参照。API は存在しないため、ここでは擬似 API と期待レスポンスを定義して挙動を明確化する。

## データソース
- `app/data/products.ts` 内の `products` 配列をカタログとして使用。
- 型: `Product { id: string; name: string; price: number; description: string; image?: string }`
- 価格は JPY（`formatJPY` で通貨フォーマット）。

## ルーティング
- 一覧: `GET /products`
- 詳細: `GET /products/:id`

## 擬似 API（期待インターフェース）

一覧取得
```http
GET /api/products
```
レスポンス 200
```json
{
  "items": [
    {"id":"p-001","name":"Tシャツ","price":1980,"description":"…"},
    {"id":"p-002","name":"スウェット","price":3980,"description":"…"}
  ],
  "page": 1,
  "pageSize": 24,
  "total": 4
}
```

詳細取得
```http
GET /api/products/{id}
```
レスポンス 200
```json
{"id":"p-001","name":"Tシャツ","price":1980,"description":"着心地の良い…"}
```
レスポンス 404
```json
{"error":"PRODUCT_NOT_FOUND"}
```

備考（production らしさ）
- キャッシュ: 一覧は CDN キャッシュ（短期: 60s）を許容、詳細は 60–300s。
- ページング/ソート/検索: `?q=…&sort=price_asc&page=1&pageSize=24` を受け付ける想定。
- 価格の整合性: クライアント表示は参考値。確定価格はチェックアウト時に再計算。

## UI 挙動（現行実装）
- 一覧 `/products`: カード表示。各商品から「カートに追加」可能（数量=1 固定）。
- 詳細 `/products/:id`:
  - 数量入力あり（最小1）。
  - 「カートに追加」または「今すぐ購入（カートへ）」で `localStorage` のカートを更新。
  - 存在しない `id` は「商品が見つかりませんでした」を表示し一覧へ導線。

## カート連携（ローカルストレージ仕様）
- キー: `ec_mock_cart`
- 形式: `[{"id":"p-001","qty":2}, …]`
- 追加: 既存 `id` は数量加算。未登録は新規追加。
- 数量: 詳細画面は 1 以上の整数にクランプ。

## シミュレーション手順と期待結果
1) 一覧表示
   - アクション: `/products` に遷移
   - 期待: 4件のカード表示、価格は `￥x,xxx` 表示
2) 一覧からカート追加
   - アクション: 任意の商品で「カートに追加」
   - 期待: `localStorage[ec_mock_cart]` に `{id, qty:1}` を追加/加算
3) 詳細で数量指定追加
   - アクション: `/products/p-004` で数量 `3` を入力→「カートに追加」
   - 期待: `p-004` の `qty` が +3（既存あれば加算）
4) 不正IDアクセス
   - アクション: `/products/does-not-exist`
   - 期待: エラーメッセージと一覧へのリンクが表示（HTTP レベルでは 200）

## 境界/エラーケース（production想定）
- 在庫切れ/非公開: 詳細取得時に 404 または `purchasable:false` を返し UI は購入不可表示。
- 価格改定: 表示価格と確定価格の差異はチェックアウトで解消（差額を案内）。
- 不正数量: 0/負数/小数は 400（UI ではクランプ）。

## 完了条件
- 一覧・詳細の導線でカート追加が可能であること。
- 不正 `id` で詳細に遷移しても UX が破綻しないこと。

