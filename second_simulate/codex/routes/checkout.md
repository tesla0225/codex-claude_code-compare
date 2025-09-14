# Checkout ルート — プロダクションレベル振る舞いシミュレーション

`app/routes/checkout.tsx` はフォーム送信でカートをクリアして `/orders` に遷移しますが、ここでは本番相当の決済・在庫・配送確定フローをシミュレートします。

## 想定/前提
- 決済: Stripe（PaymentIntent + 3DS対応）。`client_secret`はフロントへ、安全な操作はバックエンド。
- 在庫: チェックアウト開始時に「仮押さえ（reservation）」15分。期限切れで自動解放。
- 送料: 住所・配送方法で動的計算。日本国内一律/離島加算などのルール。
- 税: 表示は税込。必要に応じ内税計算してサマリに含める。
- 冪等性: セッション作成/確定ともに`Idempotency-Key`必須。

## API（擬似）
- POST `/api/checkout/sessions`
  - Body: `{ cartId }`
  - 201: `{ id, status:"created", amount, currency:"JPY", clientSecret }`
- PATCH `/api/checkout/{id}/shipping-address`
  - Body: `{ name, postalCode, prefecture, city, line1, line2, phone }`
  - 200: `{ shippingOptions:[{id,label,fee}], recommendedId }`
- PATCH `/api/checkout/{id}/shipping-method`
  - Body: `{ shippingOptionId }`
  - 200: `{ totals:{subtotal, shipping, discount, grandTotal} }`
- POST `/api/checkout/{id}/confirm`
  - ヘッダ: `Idempotency-Key`
  - Body: `{ paymentMethodId }`
  - 200: `{ status:"succeeded"|"requires_action", nextAction? }`
- POST `/api/webhooks/stripe`（サーバー内向け）
  - `payment_intent.succeeded` 受信→注文確定、メール送信

### レスポンス例
```json
{
  "id": "chk_123",
  "status": "created",
  "amount": 4510,
  "currency": "JPY",
  "clientSecret": "pi_secret_..."
}
```

## 状態遷移
`created` →（住所/配送確定）→ `ready_to_pay` →
`requires_action`（3DS）→ `paid` → `order_created` → `completed`

失敗系: `requires_payment_method`（カードNG）, `expired`（15分超過）, `canceled`

## 重要な振る舞い
- 在庫仮押さえ: SKUごとに数量確保。失敗時は即座に`409 OUT_OF_STOCK`。
- 合計の強整合: フロントの表示合計と、サーバーの請求額が一致しない場合`409 TOTAL_MISMATCH`で再見積り。
- 3DS: `requires_action`時はフロントで認証→再`confirm`。タイムアウト時は`canceled`。
- Webhook主導: 最終的な注文確定はWebhookイベントで行い、二重作成を防止（イベントIdempotency）。
- PII保護: 住所は暗号化保存、ログにはマスキング。

## エラーコード
- 400: 入力不備（郵便番号フォーマット/電話番号）
- 402: 支払拒否（限度額/不正検知）
- 409: 合計不一致/在庫不足/配送方法無効
- 410: セッション期限切れ
- 429: レート制限

## シミュレーションログ
1) セッション作成
```http
POST /api/checkout/sessions {"cartId":"c_abc"} \ 201
{"id":"chk_123","status":"created","amount":4510,"currency":"JPY","clientSecret":"pi_secret_..."}
```
2) 住所確定→配送選択
```http
PATCH /api/checkout/chk_123/shipping-address {...} \ 200
{"shippingOptions":[{"id":"s_regular","label":"通常便(2-3日)","fee":550}],"recommendedId":"s_regular"}

PATCH /api/checkout/chk_123/shipping-method {"shippingOptionId":"s_regular"} \ 200
{"totals":{"subtotal":3960,"shipping":550,"discount":0,"grandTotal":4510}}
```
3) 決済確定（3DS要求）
```http
POST /api/checkout/chk_123/confirm
Idempotency-Key: pay-1
{"paymentMethodId":"pm_xxx"} \ 200
{"status":"requires_action","nextAction":{"type":"redirect_to_url","url":"https://3ds.example"}}
```
4) 3DS完了→Webhookで注文作成
```http
POST /api/webhooks/stripe  (payment_intent.succeeded) \ 200
→ Order#2025-000012 作成、在庫確定、メール送信
```

## テスト観点
- 合計不一致時の再見積り→再確認の導線。
- 3DSタイムアウト/キャンセル時の仮押さえ解放。
- 冪等キー重複送信（モバイル再送）での安全性。
- Webhook到達遅延/重複の二重注文防止。

