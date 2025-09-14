# Products ルート — プロダクションレベル振る舞いシミュレーション

このドキュメントは `app/routes/products.tsx` / `app/routes/products.$id.tsx` のUIを、本番相当のバックエンドが存在する前提でシミュレートした結果をまとめたものです。

## 想定/前提
- 通貨: JPY（総額表示、消費税10%を含む）
- 在庫: SKUごとに`availableForSale`/`stockQty`を保持。売切れ時は購入不可。
- 画像/CDN: 画像はCDN配信、`Cache-Control: public, max-age=300, stale-while-revalidate=60`。
- 検索・絞込: カテゴリ、価格帯、在庫有無、キーワード。並び替えは新着、価格、人気。
- セキュリティ/可用性: レート制限、ETag/If-None-Match、SLO 99.9%、P99<300ms（キャッシュヒット時）。

## API（擬似）
- GET `/api/products?search=&category=&minPrice=&maxPrice=&sort=&limit=&cursor=`
  - 200: `{ items: ProductSummary[], nextCursor?: string, total?: number }`
  - 304: ETagが一致
  - 400: パラメータ不正、429: レート超過
- GET `/api/products/{id}`
  - 200: `ProductDetail`（在庫、価格、説明、バリエーション、画像）
  - 404: 存在しないID

ProductSummary 例:
```json
{
  "id": "p-001",
  "name": "Tシャツ",
  "price": 1980,
  "availableForSale": true,
  "thumbnailUrl": "https://cdn.example.com/p-001.jpg"
}
```

ProductDetail 例:
```json
{
  "id": "p-001",
  "name": "Tシャツ",
  "price": 1980,
  "description": "着心地の良いコットン100%の定番Tシャツ。",
  "availableForSale": true,
  "stockQty": 124,
  "images": ["https://cdn.example.com/p-001/1.jpg"],
  "attributes": {"color": ["white","black"], "size": ["S","M","L"]}
}
```

## 重要な振る舞い
- ページング: `limit`と`cursor`でカーソルページング。`total`は重い場合は省略可。
- キャッシュ/整合性: `ETag`/`Last-Modified`。リストのSWR、詳細は強整合（在庫/価格の鮮度優先）。
- 在庫表現: `availableForSale=false`時は「在庫切れ」表示、購入ボタンを無効化。
- 価格: キャンペーン価格がある場合`compareAtPrice`を返し、UIは二重価格表示。
- アクセシビリティ: スケルトン表示、画像には`alt`、フォーカス管理。

## エラー・リトライ
- 404: 削除/非公開商品の詳細アクセス。UIは「商品が見つかりません」を表示（リンクで一覧へ）。
- 429: バックオフして再試行（指数的+Jitter）。
- 5xx: スナックバーで再試行案内 + フォールバック文言。

## シミュレーションログ
1) 一覧取得（新着順、limit=2）
```http
GET /api/products?sort=new&limit=2 \ 200
ETag: "W/\"list:new:v1:c=abc\""
{
  "items": [
    {"id":"p-004","name":"バックパック","price":6980,"availableForSale":true},
    {"id":"p-003","name":"キャップ","price":1580,"availableForSale":true}
  ],
  "nextCursor":"c=def"
}
```
2) 2ページ目取得（304ヒットの例）
```http
GET /api/products?sort=new&limit=2&cursor=c=def
If-None-Match: "W/\"list:new:v1:c=def\"" \ 304
```
3) 詳細取得 `p-001`
```http
GET /api/products/p-001 \ 200
{
  "id":"p-001","name":"Tシャツ","price":1980,
  "availableForSale":true,"stockQty":124
}
```

## テスト観点
- 検索と並び替えの組合せ（空/ヒット多数/マルチバイト）。
- 在庫境界: 0→1、1→0遷移時のUI更新。
- キャッシュ整合: 値下げ直後に古い価格が出ないこと（詳細APIを信頼）。
- パフォーマンス: 首都圏ピーク（RPS 200）でもP95<500ms。

