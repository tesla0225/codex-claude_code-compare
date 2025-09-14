# Orders ルート — プロダクションレベル振る舞いシミュレーション

`app/routes/orders.tsx` は「ありがとうございます」画面のみですが、本番相当では注文の保存・照会・取消/返品・配送更新などが必要です。

## 想定/前提
- 注文は永続化（RDB）。`orderNumber`は人間可読連番（例: 2025-000012）。
- 支払と注文作成は疎結合（Webhooks + ジョブキュー）。
- 利用者はマイページで注文一覧/詳細を閲覧。JWT/Sessionで認可。

## API（擬似）
- GET `/api/orders?limit=&cursor=`（認証必須）
  - 200: `{ items: OrderSummary[], nextCursor? }`
- GET `/api/orders/{id}`（認証必須）
  - 200: `OrderDetail`
  - 404: 存在しない/他人の注文
- POST `/api/orders/{id}/cancel`
  - 200: `status:"canceled"`（出荷前のみ）
  - 409: 出荷準備/出荷後は取消不可
- POST `/api/orders/{id}/return`
  - 202: 返品受付→RMA発行、倉庫処理後に返金

### モデル例
OrderSummary:
```json
{
  "id":"ord_abc",
  "orderNumber":"2025-000012",
  "placedAt":"2025-09-13T03:21:45Z",
  "status":"paid",
  "grandTotal":4510
}
```

OrderDetail:
```json
{
  "id":"ord_abc","orderNumber":"2025-000012","status":"processing",
  "customer":{"name":"山田 太郎","email":"taro@example.com"},
  "shippingAddress":{"postalCode":"150-0001","prefecture":"東京都","city":"渋谷区","line1":"神宮前1-1-1"},
  "items":[{"productId":"p-001","name":"Tシャツ","unitPrice":1980,"qty":2,"linePrice":3960}],
  "totals":{"subtotal":3960,"shipping":550,"discount":0,"grandTotal":4510},
  "events":[
    {"type":"payment_authorized","at":"2025-09-13T03:21:45Z"},
    {"type":"order_created","at":"2025-09-13T03:21:46Z"}
  ]
}
```

## 状態遷移
`created` → `paid` → `processing`（在庫引当・ピッキング）→ `shipped` → `delivered` → `fulfilled`

分岐/例外:
- `payment_failed`（支払NG）
- `canceled`（出荷前の取消）
- `partially_refunded`/`refunded`（返品/返金）

## 重要な振る舞い
- 一意性/冪等性: 注文作成は`checkoutSessionId`で一意。重複イベントは無害。
- 請求/在庫の整合: 支払成功後に在庫確定。失敗時は仮押さえ解放。
- 通知: 注文確定メール/発送メール（追跡番号含む）。
- 監査ログ: 状態遷移、金額変更（返金）を完全記録。
- 個人情報保護: 住所・連絡先は最小限表示、PDF請求書は署名付きURLで限定配布。

## エラーコード
- 401/403: 非ログイン/権限なし
- 404: 注文なし/アクセス不可
- 409: 取り消し条件を満たさない
- 5xx: 一時障害（再試行）

## シミュレーションログ
1) Webhookにより注文作成
```text
03:21:45 payment_intent.succeeded 受領 → 与信OK
03:21:46 Order#2025-000012 作成（paid）
```
2) 倉庫割当→出荷
```text
06:05:10 picking完了 → processing
16:22:33 伝票発行、追跡番号 JP123456789 → shipped
```
3) 配達完了→クローズ
```text
翌日 13:02:11 delivered（置き配）
翌日 15:40:08 受領確認 → fulfilled
```

## テスト観点
- 重複Webhook（5回送信）でも注文は1件のみ。
- 出荷後の取消が409で拒否されること。
- 返品→検品→部分返金の会計整合。
- 一覧/詳細のN+1回避（Eager Load）。

