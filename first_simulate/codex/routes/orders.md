# orders ルート シミュレーション（productionレベル想定）

## 概要
- 注文確定後のサンクスページの振る舞いを整理。
- 現行実装は静的メッセージと導線（商品一覧/ホーム）を表示。注文IDや明細の表示・取得は未実装。

## ルーティング（UI）
- `GET /orders`: 「ご注文ありがとうございます！」の表示と導線を提供。

## 擬似 API（production想定）

注文取得
```http
GET /api/orders/{orderId}
Authorization: Bearer <token>
```
200
```json
{
  "orderId": "ord_20250001",
  "status": "confirmed",
  "currency": "JPY",
  "amount": 10940,
  "lines": [
    {"productId":"p-001","name":"Tシャツ","unitPrice":1980,"qty":2,"amount":3960},
    {"productId":"p-004","name":"バックパック","unitPrice":6980,"qty":1,"amount":6980}
  ],
  "customer": {"name":"山田 太郎","email":"taro@example.com"},
  "shippingAddress": {"line1":"東京都…","postal":"100-0001","country":"JP"},
  "placedAt": "2025-09-13T12:34:56+09:00"
}
```
404
```json
{"error":"ORDER_NOT_FOUND"}
```

備考（production らしさ）
- 注文完了後は CSRF 保護されたリダイレクト URL に注文ID（またはトークン）を付与し、サーバーから確定情報を再取得して表示。
- メール送信・在庫引当・請求確定・配送ラベル生成などは非同期ジョブで処理。

## シミュレーション手順と期待結果（現行）
1) チェックアウト完了後に遷移
   - アクション: `/checkout` でフォーム送信
   - 期待: `/orders` で「ご注文ありがとうございます！」と確認メッセージを表示
2) 導線
   - アクション: 「商品を探す」「ホームに戻る」
   - 期待: 各リンクへ遷移

## 拡張提案（任意：UIのみの範囲）
- `localStorage[last_order_summary]` に簡易サマリ（合計・点数）を保存して Thanks に表示（サーバー不要の擬似表示）。
- 本格対応時は `/orders/:orderId` を追加し、サーバーから詳細を取得して表示。

## 完了条件
- チェックアウト直後にサンクスメッセージが表示され、主要導線が機能する。

