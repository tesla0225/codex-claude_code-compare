# Cart ルート — プロダクションレベル振る舞いシミュレーション

`app/routes/cart.tsx` と `app/utils/cart.ts` はローカルストレージ実装ですが、ここでは本番相当のサーバーサイドカートを前提にシミュレーションします。

## 想定/前提
- カートはサーバー側で保持（Redis/DB）。`cartId`はCookie/ヘッダで関連付け。
- ゲスト→ログイン時にマージ。カートは最終更新から30日でTTL。
- 単価・割引・送料・税を都度再計算。価格は常にサーバー権威。
- 冪等性: 追加/確定処理は`Idempotency-Key`ヘッダ必須。
- 競合: ETagベースの楽観ロック（`If-Match`）。

## API（擬似）
- POST `/api/carts` → 既存があれば200で返却、なければ201
- GET `/api/carts/{cartId}` → 200 `{ items, totals, version, etag }`
- POST `/api/carts/{cartId}/items`
  - ヘッダ: `Idempotency-Key`
  - Body: `{ productId, qty }`
  - 201/200（結合）: アイテムを追加。価格・在庫検証。
  - 409: 在庫不足 / 販売不可
- PATCH `/api/carts/{cartId}/items/{itemId}`
  - ヘッダ: `If-Match: <etag>`
  - Body: `{ qty }`
  - 200: 数量更新、合計再計算
  - 412: ETag不一致（他端末で更新済）
- DELETE `/api/carts/{cartId}/items/{itemId}`
  - 204: 削除
- POST `/api/carts/{cartId}/merge`（ゲスト→ユーザー）
  - 200: サーバー側で重複SKUを集約、上限/在庫再チェック

### モデル例
Cart（レスポンス）:
```json
{
  "id": "c_abc",
  "items": [
    {"id":"ci_1","productId":"p-001","name":"Tシャツ","unitPrice":1980,"qty":2,"linePrice":3960}
  ],
  "totals": {"subtotal":3960, "discount":0, "shipping":550, "tax":0, "grandTotal":4510},
  "version": 7,
  "etag": "W/\"cart:c_abc:v7\""
}
```

## 重要な振る舞い
- 在庫チェック: 追加/更新時に`stockQty`確認。上限（例: 同一SKU 10点まで）。
- 価格の正規化: フロント送信価格は無視。サーバーで単価を再読込し計算。
- プロモ/クーポン: 適用順序（商品割引→注文割引→送料割引）を厳密化。
- 冪等性: 同一`Idempotency-Key`は前回のレスポンスを返却。
- 競合解決: `412`時は最新を再取得し差分マージ→再送。
- アクセシビリティ: UIは数量変更を楽観的に表示しつつ失敗時リバート。

## エラーコード
- 400: 無効な数量/パラメータ
- 404: カート/アイテムが存在しない
- 409: 在庫不足/販売停止/上限超過
- 412: ETag不一致（再取得が必要）
- 429: レート制限
- 5xx: 一時的障害（ユーザーには再試行案内）

## シミュレーションログ
1) カート作成→アイテム追加
```http
POST /api/carts \ 201
{
  "id":"c_abc","items":[],"totals":{"subtotal":0,"shipping":0,"grandTotal":0},
  "etag":"W/\"cart:c_abc:v1\""
}

POST /api/carts/c_abc/items
Idempotency-Key: add-1
{
  "productId":"p-001","qty":2
} \ 201
{
  "id":"c_abc",
  "items":[{"id":"ci_1","productId":"p-001","unitPrice":1980,"qty":2,"linePrice":3960}],
  "totals":{"subtotal":3960,"shipping":550,"grandTotal":4510},
  "etag":"W/\"cart:c_abc:v2\""
}
```
2) 数量更新（競合発生→再取得）
```http
PATCH /api/carts/c_abc/items/ci_1
If-Match: W/"cart:c_abc:v2"
{"qty":3} \ 412

GET /api/carts/c_abc \ 200  (etag=v3)

PATCH /api/carts/c_abc/items/ci_1
If-Match: W/"cart:c_abc:v3"
{"qty":3} \ 200
```
3) 在庫不足
```http
POST /api/carts/c_abc/items
Idempotency-Key: add-2
{"productId":"p-004","qty":9999} \ 409
{"code":"OUT_OF_STOCK","message":"在庫が不足しています"}
```

## テスト観点
- 上限値境界（10→11）と在庫0遷移。
- 冪等キー重複送信の安全性（タイムアウト後の再送）。
- 競合時のリバート/再適用とUIの一貫性。
- 価格改定直後の合計再計算の正確性。

