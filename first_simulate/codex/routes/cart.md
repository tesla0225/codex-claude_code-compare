# cart ルート シミュレーション（productionレベル想定）

## 概要
- カートの取得/更新/削除と小計・合計の計算、チェックアウトへの遷移を整理。
- 現行はローカルストレージでカートを管理。production ではサーバーサイド・セッション/トークン化されたカートIDでの運用を想定。

## ルーティング（UI）
- `GET /cart`: 現在のカート内容を表示。数量変更・削除・小計/合計を提供。
- 「レジに進む」→ `/checkout` へ遷移。

## クライアント内状態（現行実装）
- キー: `ec_mock_cart`
- 構造: `CartItem[]`（`[{ id: Product["id"], qty: number }]`）
- マッピング: 画面表示時に `app/data/products.ts` の `products` と結合し `name/price` を解決。
- 合計: `sum(price * qty)` を JPY で表示。
- 数量変更: 最小 1 にクランプし、即時 `localStorage` へ反映。
- 削除: 指定 `id` を配列から除外。
- 破損データ: JSON 解析失敗や配列以外は空配列にフォールバック。

## 擬似 API（production想定）

カート取得
```http
GET /api/cart
Authorization: Bearer <token> | Cookie: cart_id=...
```
200
```json
{
  "id": "cart_abc123",
  "currency": "JPY",
  "items": [
    {"lineId":"li_1","productId":"p-001","name":"Tシャツ","unitPrice":1980,"qty":2,"amount":3960},
    {"lineId":"li_2","productId":"p-004","name":"バックパック","unitPrice":6980,"qty":1,"amount":6980}
  ],
  "subtotal": 10940,
  "discount": 0,
  "shipping": 0,
  "tax": 0,
  "total": 10940
}
```

アイテム追加
```http
POST /api/cart/items
Content-Type: application/json

{"productId":"p-001","qty":1}
```
- 200/201: 追加後のカートを返却
- 400: 数量不正 / 404: 商品なし / 409: 在庫不足

数量更新
```http
PATCH /api/cart/items/{lineId}
{"qty": 3}
```

削除
```http
DELETE /api/cart/items/{lineId}
```

備考（production らしさ）
- 価格・在庫の正規化はサーバー側で実施。UI は結果のみ反映。
- クーポン/配送/税はチェックアウト直前またはサーバーで再計算。
- 同期衝突は ETag/バージョン番号で防止。

## シミュレーション手順と期待結果
1) 空カート
   - 前提: `localStorage[ec_mock_cart]` を未設定 or `[]`
   - 期待: 「カートは空です」と表示、商品一覧への導線あり
2) 追加済み状態
   - 前提: `[{"id":"p-001","qty":2},{"id":"p-004","qty":1}]`
   - 期待: 2行表示、合計 `￥10,940`
3) 数量変更
   - アクション: `p-001` を `3` に変更
   - 期待: `ec_mock_cart` が即時更新、合計が再計算
4) 削除
   - アクション: `p-004` を削除
   - 期待: リストから除去、合計更新
5) レジへ
   - アクション: 「レジに進む」
   - 期待: `/checkout` へ遷移

## 境界/エラーケース（production想定）
- 破損データ: パースできない場合は空カートとして扱い、ユーザーに復旧導線を提示。
- カタログ不一致: カート内 `productId` がカタログに存在しない場合はその行をスキップし警告（現行はフィルタで除外）。
- 数量下限: `qty < 1` は 400。UI では 1 にクランプ。
- 在庫不足/販売停止: 409/410 とし、当該行をエラー表示。

## 完了条件
- 数量変更/削除で正しく `localStorage` が更新され合計が整合する。
- 非整合データでも画面が破綻せず復旧できる。
