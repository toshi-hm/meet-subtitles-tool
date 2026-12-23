# 判断記録

## 2026-12-23: Chrome Identity APIによるOAuthへの移行

### 事象（redirect_uri_mismatch）

`launchWebAuthFlow` による手動のリダイレクト認証では、Chrome拡張機能用OAuthクライアントでも `redirect_uri_mismatch` が発生した（Issue #33）。

### 事実（Chrome Identity API）

- [Chromeの公式文書](https://developer.chrome.com/docs/extensions/reference/api/identity)では、`getAuthToken` がManifestの `oauth2` を使い、トークンのキャッシュと期限切れをChromeが管理する。無効なトークンは `removeCachedAuthToken` で破棄してから再取得する。
- [Edgeの公式文書](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/api-support)では、`identity.getAuthToken` は未対応である。

### 判断（Chrome標準OAuth）

- 2026-08-29の「OAuth Client IDの設定」の判断を置き換え、Client IDと `drive.file` をManifestで宣言して `getAuthToken` を使う。
- Drive保存はChromeだけで提供し、Edgeでは利用できないことを表示する。
- 旧方式で保存したトークンとClient IDは、拡張機能の更新時に拡張機能storageから削除する。

### 理由（Chrome標準OAuth）

リダイレクトURIの管理と、リフレッシュトークンの保存をなくせるためである。

## 2026-12-20: lintとformatツールの移行

### lintとformatツールの判断

- TypeScriptとJavaScriptの静的解析には `bun lint` を使う。
- 対応するソースとドキュメントの整形には `bun fmt` を使う。
- Markdownの品質検査には `markdownlint-cli2` を継続して使う。

### lintとformatツールを選んだ理由

Bun 1.5.0で `bun lint` と `bun fmt` が正式に入り、lintとformatのツールをBunに寄せられるためである。Bun lintはMarkdownの品質ルールを扱わず、Bun fmtの整形だけではMarkdown lintの検査を代替できないため、Markdownの検査だけは `markdownlint-cli2` を残す。

## 2026-08-29: Google Drive OAuth

### 事実（OAuth）

- Google Meetへのログイン状態と、拡張機能がGoogle Drive APIを呼び出す認可は別である。
- Drive APIはOAuthスコープを要求する。
- Chrome拡張機能ではIdentity APIでOAuthアクセストークンを取得できる。
- `drive.file` はアプリが作成・利用するファイルに限定されたスコープである。

### 判断（OAuth）

- Drive保存機能にはOAuthを採用する。
- 基本スコープは `drive.file` とする。
- OAuth同意はDrive保存操作のタイミングで表示し、拡張機能起動時には表示しない。
- トークン取得とDrive API呼び出しはservice workerに集約する。

### 理由

Meetの認証だけに依存すると、拡張機能がDriveへ書き込める権限の境界を明示できない。ユーザーに保存先と権限を説明して同意を得る方が安全である。また、全Drive権限より `drive.file` の方が最小権限で要件を満たしやすい。

## 2026-08-29: OAuth Client IDの設定

### OAuth Client IDの事象

OAuth Client IDの未設定時に、Chrome Identity APIの `bad client id` エラーがそのまま利用者へ表示されていた。

### OAuth Client IDの判断

Manifestへ未設定のClient IDを埋め込む方式をやめ、拡張機能ポップアップでClient IDを入力・保存し、service workerのWeb認証フローで利用する。Client IDはパスワード入力欄で表示を隠すが、秘密情報としては扱わず、Client Secretは要求しない。OAuthエラーは日本語の設定案内へ変換する。

### OAuth Client IDの理由

OAuth Client IDは公開識別子であり、拡張機能のManifestや認証URLに含まれる。一方、未設定時の生エラーは利用者に原因と対処を伝えないため、ポップアップに設定手順を集約し、認証失敗時の表示を安全な日本語メッセージに統一する。

## 2026-08-29: 待機画面のOAuth

### 要望

会議に入室する前の待機画面でGoogle Drive OAuthを完了できるようにする。

### 判断

Meetページのフローティングパネルに字幕0件のときだけ `Drive接続` を表示し、ユーザー操作で認証専用メッセージを送る。字幕本文を含むDrive同期は、字幕取得後の `Drive保存` 操作または定期・終了時同期で行う。

### 待機画面OAuthを採用する理由

入室前にOAuthを済ませると会議終了時の認証待ちを避けられる。一方、認証専用処理と字幕同期を分離することで、待機画面の操作で字幕本文を外部へ送らずに済む。

## 2026-08-29: Meet UIテキストの誤取得防止

### 事象

Meet待機画面の状態通知、ボタン、言語一覧などが字幕として保存された。

### UIテキスト誤取得への判断

汎用の `[aria-live]` 領域は字幕ルート候補に含めない。字幕ルートはMeetの字幕専用属性・クラス・`jsname`に限定し、アクセシビリティ通知領域を走査しない。

### UIテキスト誤取得を防ぐ理由

Meetの `[aria-live]` は字幕以外の画面状態や操作案内にも使われるため、字幕ルートとして扱うと待機画面や設定メニューの文言を誤って収集する。

### 実際の字幕DOMに基づく検出

利用者から提供されたMeetのDOMを確認し、字幕領域を `[role="region"][aria-label="字幕"]`、発話単位を `.nMcdL`、話者名を `.NWpY1d`、本文を `.ygicle` として扱う。字幕行に付属する操作ボタンは本文抽出から除外する。

話者表示が `あなた` の場合は、Meet画面上の表示名候補を優先する。`として参加中` に含まれる値がメールアドレスの場合は採用せず、表示名を取得できない場合は `自分` とする。提示された字幕DOMには表示名が含まれないため、メールアドレスから表示名を推測しない。

## 2026-08-29: パネル表示タイミング

### パネル表示に関する要望

`https://meet.google.com/home` や入室前の待機画面ではポップアップを表示せず、会議に入室している間だけ表示する。

### パネル表示タイミングの判断

Meetの退出コントロールが検出できた状態を入室済みと判定し、その後にパネルと字幕監視を開始する。退出・会議終了時はパネルを破棄する。

### パネル表示タイミングの理由

Meetのホームや待機画面にも字幕設定・アクセシビリティ用のUIが存在するため、URLだけでなく入室状態を確認して機能を開始する必要がある。

## 2026-08-29: IndexedDB保持期間

### IndexedDB保持期間の要望

MeetごとのIndexedDBデータを、書き込み開始から24時間経過後に自動削除する。

### IndexedDB保持期間の判断

セッション作成時に24時間後の削除期限を記録し、Meetページ起動時とページ表示中の定期処理で期限切れのセッション、字幕、同期キューを削除する。期限のない旧レコードは開始時刻から期限を計算する。

### IndexedDB保持期間の理由

字幕本文を長期間ブラウザ内に残さず、Meet単位で保持期間を一貫させるためである。content scriptのIndexedDBはMeetページのストレージ境界にあるため、Meetページが動作したタイミングで削除処理を実行する。

## 2026-08-29: タブ終了時の保存

### 事実（タブ終了）

ページ終了イベントからネットワーク通信を開始しても、ブラウザが非同期処理の完了を保証するとは限らない。

### 判断（タブ終了）

IndexedDBを常時保存の正とし、Driveには会議中の定期同期と終了時の最終同期を組み合わせる。終了時の同期に失敗しても、未同期状態を次回再試行できるようにする。

## 2026-08-29: 時刻表現

### 判断（時刻表現）

ユーザー指定の `hh:mm:ss` は会議セッション開始からの経過時間として扱う。Meetの字幕DOMから安定した時刻を取得できない可能性があるためである。これは実装上の仮定であり、実際の時刻表示を求められた場合は変更する。

## 2026-09-02: 会議中の字幕履歴表示

### 要望（会議中の字幕履歴表示）

Meet側の字幕表示から古い発話が見えなくなっても、保存操作をせず会議中に冒頭から確認できるようにする。

### 判断（会議中の字幕履歴表示）

IndexedDBへ保存した同一セッションの字幕をフローティングパネル内のスクロール領域へ表示する。新しい字幕の取得時は末尾を表示中の場合だけ自動追従し、履歴をさかのぼっている場合は現在位置を維持する。

### 理由（会議中の字幕履歴表示）

既存のIndexedDB保存を表示の正として利用することで、Meet DOMに残らない古い字幕を再利用できる。保存ボタンを押すことを閲覧の前提にせず、会議中の確認とコピー・TXT保存・Drive保存を分離できる。

## 2026-09-02: clone後に利用できるChrome拡張ビルド

### 事実

Chromeの「展開して読み込む」は、`manifest.json`をルートに含むビルド済み拡張ディレクトリを必要とする。GitHub Actionsの実行環境に置かれたartifactだけでは、後からリポジトリをcloneした利用者の作業ツリーには含まれない。

### 判断（clone後に利用できるChrome拡張ビルド）

`main`へのpush後にGitHub ActionsでWXTのChrome MV3ビルドを実行し、生成物をリポジトリ直下の`extension`へコピーして自動コミットする。`extension`だけの変更ではworkflowを再実行しない。

### 理由（clone後に利用できるChrome拡張ビルド）

ビルド成果物を`main`へ反映することで、一般ユーザーはBunやNode.jsを用意せず、clone後に`extension`を選択するだけで利用できる。生成物の自動コミットはソースとの差分管理が必要になるため、Actionsの生成処理を単一のworkflowへ集約する。

## 2026-09-08: 長時間字幕の差分描画と保存直列化

### 事象（長時間会議）

字幕履歴が長くなると、字幕の保存・表示とパネル操作が停止することがある。

### 分析

字幕候補の保存完了ごとにIndexedDBから同一セッションの全件を読み出し、履歴全件のDOMを再生成していた。履歴件数の増加に伴って更新コストが増え、MutationObserverの再スキャンと重なった際にメインスレッドと保存処理が過負荷になる構造だった。

### 判断（長時間字幕）

- パネルは発話IDごとのDOM要素を再利用し、既存発話の更新と新規発話の追加だけを行う。
- 新規発話の通常の追記は末尾へ追加し、順序が崩れた場合だけ挿入位置を探索する。
- 字幕のIndexedDB保存をPromiseキューで直列化し、保存完了ごとの全件再読込を行わない。
- ユーザー操作・定期同期・終了時同期は、保留中の字幕保存が完了してからIndexedDBを読み出す。
- IndexedDBには全件を保存し、画面側はCSSのcontent-visibilityで長い履歴の描画コストを抑える。

### 検証上の制約

大量履歴のDOMテスト、型チェック、lint、format、Markdown lint、ビルドで検証する。Google Meetの実DOM・ブラウザの長時間動作・ボタン応答は、ChromeとEdgeで長時間会議を使った手動確認が必要である。
