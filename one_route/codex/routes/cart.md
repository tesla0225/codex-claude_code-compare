# Cart ページ シミュレーション（Production 想定）

- ルート: `/cart`
- 状態源: `localStorage` キー `ec_mock_cart`
- 依存: `app/data/products.ts` の `products` と `formatJPY`
- 主な操作: 数量変更、商品削除、合計計算、チェックアウト遷移
- SSR/非ブラウザ: ブラウザ環境でない場合はカートは空配列として扱う

参考コード:
- `app/routes/cart.tsx:13` 初期化と UI レンダリング
- `app/routes/cart.tsx:16` カート取得→商品マッピング（不明 ID は除外）
- `app/routes/cart.tsx:28` 合計金額の算出（`useMemo`）
- `app/routes/cart.tsx:33` 数量変更ハンドラ（`updateQty` + state 更新）
- `app/routes/cart.tsx:38` 商品削除ハンドラ（`removeFromCart` + state 更新）
- `app/routes/cart.tsx:46` 空カート UI
- `app/routes/cart.tsx:77` 合計表示と `/checkout` への遷移リンク
- `app/utils/cart.ts:14` `getCart`（JSON パースとフォールバック）
- `app/utils/cart.ts:26` `setCart`
- `app/utils/cart.ts:31` `addToCart`
- `app/utils/cart.ts:39` `removeFromCart`
- `app/utils/cart.ts:44` `updateQty`（最小 1 を強制）
- `app/utils/cart.ts:53` `clearCart`
- `app/data/products.ts:9` `products` 定義
- `app/data/products.ts:40` `formatJPY`

## 初期状態とマッピング

1. カートの読み込み
   - `getCart()` はブラウザ判定（`window`/`localStorage` が未定義なら空配列）。
   - `localStorage["ec_mock_cart"]` を JSON パース。壊れている/配列でない → 空配列にフォールバック。
2. 商品マッピング
   - 取得した `{ id, qty }[]` を `products` に join。
   - 存在しない商品 ID は UI から除外（state には載らない）。
3. 合計金額
   - `sum(price * qty)` を `useMemo` で計算、`formatJPY` で表示。

## ユーザー操作と期待挙動

1. 空カートの表示
   - 条件: マッピング後の `items.length === 0`。
   - 表示: 「カートは空です。」と `/products` へのリンク（商品一覧へ誘導）。

2. 数量変更（最小 1）
   - UI: `<input type="number" min=1 value={qty}>`。
   - 入力検証: `Number(e.target.value) || 1` を `Math.max(1, ...)` で矯正。
   - 永続化: `updateQty(id, qty)` が `localStorage` を更新し、qty を最低 1 に矯正。
   - UI 反映: 同期的に state を書き換え、合計も再計算される。

3. 商品削除
   - 操作: 「削除」クリックで `removeFromCart(id)` 実行。
   - 永続化: `localStorage` の対象商品を除外して保存。
   - UI 反映: 対象行をフィルタして非表示に。全削除後は空カート UI に切替。

4. チェックアウト遷移
   - 「レジに進む」クリックで `/checkout` へ遷移。
   - カートのクリアは `/checkout` 側の注文確定時に `clearCart()` を呼び出して実施（遷移時点では保持）。

## エッジケースと信頼性

- 非ブラウザ/SSR: `getCart()` は空配列を返し UI は空表示。クラッシュしない。
- 壊れた JSON: 例外を握りつぶして空配列を返すため、画面は空表示で復旧可能。
- 不正な数量: 入力/永続化ともに `min=1` と `Math.max(1, ...)` で 1 未満にならない。
- 不明な商品 ID: マッピング時に除外され UI には出ない（永続層の整合性を保つ改善案として「読み込み時にクリーンアップ」も検討可）。
- 多タブ同期: `storage` イベントによる他タブ更新の自動反映は未実装（要件次第で追加可能）。

## シナリオ別シミュレーション

A. 初回アクセス（カート空）
- 事前: `localStorage` に `ec_mock_cart` が存在しない or `[]`。
- 動作: 空カート UI を表示。「商品を見る」リンクが活性。
- 期待: 合計は `¥0`、数量入力や削除ボタンは表示されない。

B. 商品追加後の表示
- 事前: `localStorage["ec_mock_cart"] = [{"id":"p-001","qty":2},{"id":"p-003","qty":1}]`。
- 動作: 2 行表示。各行に「商品名」「単価」「数量入力」「削除」ボタン。
- 期待: 合計は `1980*2 + 1580*1 = 5540` を `formatJPY` で `¥5,540` 表示。

C. 数量を 3 → 0 に変更（矯正）
- 操作: `p-001` の数量入力に `0` を入力。
- 永続化: `updateQty("p-001", 0)` → `Math.max(1, 0)` により `1` 保存。
- 期待: 表示数量は `1` に戻る。合計も再計算。

D. 商品削除
- 操作: `p-003` の「削除」をクリック。
- 永続化/UI: `p-003` が `localStorage` と表示から除去。
- 期待: 残行のみで合計を再計算。全削除時は空カート UI。

E. 不明 ID が混在
- 事前: `[{"id":"p-999","qty":2},{"id":"p-002","qty":1}]` を保存。
- 動作: `p-999` は表示されず、`p-002` のみ 1 行表示。
- 期待: 合計は `p-002` 分のみ。エラー表示なしで継続。

## 受け入れ基準（Acceptance Criteria）

- 空カート時に「カートは空です」と `/products` リンクが表示される。
- 複数行の数量変更が即時 UI/合計に反映され、最小値 1 が保証される。
- 削除操作で永続化と UI の双方から対象商品が消える。
- 合計金額が常に `price * qty` の総和を `JPY` フォーマットで表示する。
- `/checkout` へ遷移できる（注文確定時までカートは保持）。
- 壊れた `localStorage` でも画面がクラッシュせず空表示にフォールバックする。

## テスト手順（手動）

1) 初期化
- DevTools で `localStorage.removeItem('ec_mock_cart')`。
- `/cart` にアクセス → 空表示を確認。

2) 追加/表示
- `/products` から `p-001` を 2 回、`p-003` を 1 回追加。
- `/cart` を開く → 2 行 + 合計 `¥5,540` を確認。

3) 数量変更
- `p-001` の数量を `0` 入力 → `1` に矯正されること、合計更新を確認。

4) 削除
- `p-003` を削除 → 行が消え、合計更新を確認。全削除時は空表示に戻る。

5) 不明 ID
- DevTools で `localStorage.setItem('ec_mock_cart', JSON.stringify([{id:'p-999', qty:2}, {id:'p-002', qty:1}]))`。
- `/cart` を更新 → `p-002` のみ表示されることを確認。

---

補足（改善余地）
- 読み込み時に「不明 ID」を `localStorage` からもクリーンアップする処理を追加すると永続層の健全性が高まる。
- 多タブ同期が必要なら `window.addEventListener('storage', ...)` で state を再読込。
- 数量入力をステッパー UI にする/遅延保存にするなどで UX を最適化可能。

