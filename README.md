# 振替人件費 入力・照合システム（GitHub Pages ＋ GAS）

画面＝GitHub Pages（このリポジトリ）／データ＝Googleスプレッドシート（GASがAPIとして動作）

## 構成
```
index.html / config.js / manifest.webmanifest / sw.js / icons/   … 画面（GitHub Pagesに置く）
gas/Code.gs / gas/Seed.gs / gas/appsscript.json                    … API（スプレッドシートのApps Scriptに貼る）
```

## 導入手順

### 1. GAS（データ側）
1. 新しいスプレッドシートを作成 →「拡張機能」→「Apps Script」。
2. `gas/Code.gs` を `Code.gs` に貼り付け。「＋」→「スクリプト」で `Seed` を作り `gas/Seed.gs` を貼り付け。
3. 歯車「プロジェクトの設定」→「appsscript.json マニフェスト ファイルをエディタで表示する」にチェック → `appsscript.json` を `gas/appsscript.json` の内容に置き換え。
4. 関数 `setup` を実行（権限を承認）。シートと初期データ（マスター・4〜10月分・11月は受付中）が作られ、**管理者キー**が実行ログに出ます（シート「管理者」のA2にも保存。変更可）。
5. 「デプロイ」→「新しいデプロイ」→ ウェブアプリ（実行ユーザー＝自分、アクセスできるユーザー＝**全員**）→ 表示された **…/exec のURL** をコピー。

### 2. GitHub Pages（画面側）
1. GitHubで新しいリポジトリを作成（Public。例：`furikae-app`）。
2. `config.js` の `API_URL` を、手順1-5のURLに書き換える。
3. `index.html`・`config.js`・`manifest.webmanifest`・`sw.js`・`icons/` をリポジトリ直下にアップロード（`gas/` フォルダは置かなくてOK）。
4. 「Settings」→「Pages」→ Source＝「Deploy from a branch」→ `main` / `/ (root)` → Save。数分後に `https://<アカウント名>.github.io/<リポジトリ名>/` で開けます。

### 3. 配布
- 上記URLを各部門に共有。管理者（経理部）だけに管理者キーを伝え、画面右上「管理者ログイン」で入力してもらう。
- スマホ・タブレット・PCのホーム画面（デスクトップ）に置くには、右上の「ホーム画面に追加」を押す（iPhone/iPadはSafariの共有 →「ホーム画面に追加」）。アイコンはCHIBOのロゴです。

## 運用メモ
- 管理者キーが必要な操作：マスター変更、入力の受付開始／締め切り、期限設定、経理確認チェック。
- 一般ユーザーは「入力受付中」の月だけ入力・修正できます（サーバー側でも拒否）。
- 他の人の変更は15秒ごとに自動反映。
- GASのコードを直したら、「デプロイを管理」→ 編集 → 新バージョン で更新（URLは変わりません）。
- 画面を更新した場合、`sw.js` の `CACHE` 名（furikae-v1）を v2 などに変えると、端末のキャッシュが入れ替わります。
- 管理者キーを変えたいときは、シート「管理者」のA2を書き換えるだけです。
- データは店間の振替額のみですが、URLを知っている人は誰でも読み書きできる構成です（管理者操作はキーで保護）。
