# checkout ルート シミュレーション（productionレベル想定）

## 概要
- お届け先情報の入力と注文確定のフローを production 想定で定義。
- 現行実装はフォーム送信時に `localStorage` のカートをクリアし `/orders` に遷移。決済・注文番号の発行・メール送信などは UI メッセージのみ。

## ルーティング（UI）
- `GET /checkout`: 名前・住所を入力。カートが空ならボタンは disabled。
- `POST /checkout`（擬似）: 送信で注文確定扱い→ `/orders` に遷移。

## フォームバリデーション
- 必須: `name`, `address`
- カート空判定: `getCart().length === 0` なら確定ボタン disabled（「カートが空です」ツールチップ）。

## 擬似 API（production想定）

注文作成（決済オーソリ込みの簡易モデル）
```http
POST /api/checkout
Content-Type: application/json
Authorization: Bearer <token> | Cookie: cart_id=...

{
  "cartId": "cart_abc123",
  "customer": {"name":"山田 太郎","email":"taro@example.com"},
  "shippingAddress": {"line1":"東京都…","postal":"100-0001","country":"JP"},
  "paymentMethod": {"type":"card","token":"tok_xxx"}
}
```
200
```json
{
  "orderId": "ord_20250001",
  "status": "confirmed",
  "currency": "JPY",
  "amount": 10940,
  "customer": {"name":"山田 太郎"},
  "placedAt": "2025-09-13T12:34:56+09:00"
}
```
- 400: 入力不備 / 402: 決済失敗 / 409: 在庫不足 / 422: 価格再計算差異あり

備考（production らしさ）
- 価格・在庫の再検証: 注文確定時に最新情報で計算、差異があればユーザーに再同意を要求。
- 決済フロー: 3D セキュアや分割/ポイント等の分岐を想定。ここではトークン受け取り→サーバーでオーソリ。
- 重要イベント: `order.created`, `payment.authorized`, `email.order_confirmation.sent` を非同期発火。

## シミュレーション手順と期待結果
1) 空カートでアクセス
   - 前提: `localStorage[ec_mock_cart]` 未設定 or `[]`
   - 期待: 注文ボタンが disabled、タイトルに「カートが空です」
2) 入力→注文確定
   - 前提: カートに `p-001 x2`
   - アクション: 名前・住所を入力して送信
   - 期待: `ec_mock_cart` が `[]` にクリアされ `/orders` に遷移
3) 再訪問
   - 期待: 直前の注文情報は画面に保持されない（現行は Thanks のみ）。

## 境界/エラーケース（production想定）
- 住所不正: 400（住所正規化・郵便番号チェック）。
- 決済失敗: 402（カード拒否/オーソリ失敗）。
- 在庫不足: 409（不足商品の行を特定し再編集を促す）。
- 価格差異: 422（最新価格での再同意を要求）。

## 完了条件
- カートが空のときに注文できない。
- フォーム送信でカートがクリアされ、Thanks に遷移する。

