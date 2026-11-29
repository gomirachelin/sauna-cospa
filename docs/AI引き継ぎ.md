# AI引き継ぎ

最終更新：2026-11-29

## 2026-11-29 絵文字を外した

- **実施内容**：公開HTML、`scripts/`、`data/rankings.json`、`css/` から絵文字・丸数字・★・▶・◎・△を削除。10項目は「01 サウナ」形式。サウナ大学のアイコン枠は金の菱形と細線。レッスンと用語は `python3 scripts/build_daigaku_pages.py` で作り直し。
- **判断と理由**：絵文字が墨金の質感に合わないため。意味は残し、印だけを番号と金の線にした。℃ と文中の → は残した。
- **守ったこと**：GA4、空の `ZEMI_NOTE_URL`、サイトマップ254件、ハット・マット非掲載、アフィリエイトリンク。
- **確認**：HTML・スクリプト・JSON・CSSの絵文字は0件。2026-11-29 に PR #13 をマージし、本番のテルマー湯のページで「01 サウナ」と絵文字なしを確認した。

## 2026-11-29 デザイン案「墨金」を全ページに適用

- **実施内容**：`css/site.css` を墨金（黒・金・明朝）の正本にした。全260 HTMLがこれを読む。レッスン113・用語76は `python3 scripts/build_daigaku_pages.py` で作り直し。装飾写真は `assets/images/atmosphere/`。キャプションで施設写真ではないと明示。
- **判断と理由**：オーナー選定の案Aに合わせ、長文は行長およそ40字・行間1.85・生成り色の文字で読む負担を下げるため。文章・点数・リンクは変えていない。
- **守ったこと**：GA4は全ページ。`ZEMI_NOTE_URL` は空。ハット・マット比較は戻していない。サイトマップ254件は変更なし。
- **確認**：CSS未読込0、GA欠落0、内部リンクの実在しない飛び先0。本番未反映。

## 2026-11-29 サウナハット・サウナマット比較ページを外した

- **実施内容**：比較ページの中身を消し、古いアドレスはトップへすぐ移すページにした。トップ・フッター・レビュー・サウナ大学（レッスン、用語、本棚、入り口）からのリンクを削除。`sitemap.xml` と `data/urls.json` からも外した。作り直しは `scripts/build_daigaku_pages.py` と `scripts/gen_reviews.py`。
- **判断と理由**：準備中の商品枠がサイトの質を下げるため。移し先をトップにしたのは、すでに公開されていたアドレスを行き止まりにしないため（`category/review/` と同じ転送の形）。
- **守ったこと**：GA4（G-GTF2GM6DNJ）は残した。ふるさと納税ガイドとAmazon・楽天のリンクは残した。`ZEMI_NOTE_URL` は空。有料講義の本文とアクセスコードは足していない。
- **確認**：比較ページへのリンク残りなし。サイトマップは254件・重複なし・このページなし。`build_daigaku_pages.py --check` と `check_url_data.py` は合格。本番未反映。

## 2026-11-29 サウナ大学のレッスンと用語を1ページずつにした

- **実施内容**：無料113レッスンと用語76語を `daigaku/l16-1/` と `daigaku/yogo/totonou/` の静的HTMLにした。目次から全部リンク。サイトマップは254件。作り直しは `python3 scripts/build_daigaku_pages.py`。
- **判断と理由**：1つのURLだと検索に1ページ分しか出ないため。章ページは作らず、パンくずはサウナ大学の見出しへ戻す。`urls.json` は旧ブログの転送表なので、学習ページはそこへ足さない。
- **守ったこと**：GA4（G-GTF2GM6DNJ）は全新規ページにあり、既存ページからも消していない。`ZEMI_NOTE_URL` は空。有料講義の本文は入れていない。
- **確認**：内部リンク壊れ0。ブラウザでレッスン本文、次へ、用語、サウナ大学のホームと学ぶ画面を確認。本番未反映。

## 2026-11-27 経営ゼミのnote販売準備とアフィリエイト導線

- **実施内容**：経営ゼミの修了条件とアクセスコード入力を外し、概要と購入欄だけを公開。有料講義の本文は公開HTMLから削除（`.nojekyll` のためフォルダ退避はしない）。トップとフッターからふるさと納税ガイドとハット・マット比較へ進める。宿泊レビューのうち、楽天の施設番号を確認できた6件に既存と同じ宿リンクを追加。
- **判断と理由**：購入から閲覧までをnoteで完結させ、運営者が仲介しないため。本文をリポジトリに残すと公開URLになるため。
- **KENJIさんの次の1手**：コミット `c56bded` の `ZEMI_LECTURES` をnoteの有料記事へ移す。公開後、`sauna-daigaku.html` の `ZEMI_NOTE_URL` にそのURLを貼る。ハット比較の商品枠を足す作業は、2026-11-29にページごと外したのでしない。
- **確認**：内部リンク壊れ0。サウナ大学の無料機能（113レッスン、腕試し、用語、修了証）は動く。本番未反映。

## 2026-11-25 検索・SNS向けの技術対応（本文と見た目は維持）

- **実施内容**：
  1. 全ページに日本語の title・説明、canonical、OGP、Twitterカード、JSON-LD を追加。共有画像は `assets/images/og-default.png`。入れ直しは `python3 scripts/seo_meta.py`。レビュー一覧の再生成（`scripts/gen_reviews.py`）でも同じ処理が入る。
  2. 壊れていた WORLD リンク（`href=\"...\"`）と、重複投稿2件の meta refresh（`/sauna-cospa/` なし）を修正。`category/review/` の案内ページ、404 とトップの旧 `?page_id=` 案内を追加。
  3. `sauna-daigaku.html` に章・レッスン見出し・用語の静的HTMLを追加。クイズ・修了証・学ぶ・用語画面は維持。存在しない `/sauna-sw.js` の登録は外した。画像と webmanifest のパスは `/sauna-cospa/` 付き。
- **判断と理由**：流入がほぼ無いので、クローラとSNSが読める情報を先に足す。レッスン本文の完全分割は大きいので、見出しと用語までを第一歩にした。
- **確認**：内部リンク 68ファイル・壊れ0。ランキング・地図・URL検査は合格。ブラウザで主要導線とサウナ大学の操作、旧URL案内を確認。
- **公開**：未公開（PRマージ待ち）。本番URLは変えていない。
- **残作業**：レッスン本文の静的ページ化、組織サイト直下の robots.txt、旧ホスト（kenji0618y / sauna-cospa.com）の転送確認、Search Console 登録、レビュー個別の共有画像。



## 2026-11-23 「AREA」ページ刷新（白い地図廃止）、「WORLD」新設、楽天トラベル宿泊＆ふるさと納税絞り込み追加

- **実施内容**：
  1. `map/index.html` から白いLeaflet地図を廃止し、地方ボタン・都道府県チップ・条件フィルター（`🏨 泊まれるサウナ（楽天トラベル）`・`🎁 ふるさと納税対象`・`📖 正直レビュー記事あり`・`🍃 外気浴あり`・`🔥 ロウリュあり`）で施設カードを探せる「AREA」ページへ刷新（URL `/sauna-cospa/map/` は維持）。`scripts/build_map_data.py` もポリゴン依存を除去して176施設同期に対応。
  2. 海外サウナ専用ページ `world/index.html`（`/sauna-cospa/world/`）を新設し、「Yunomori Onsen & Spa（タイ）」の10項目採点と特徴を掲載。全60ページのヘッダー・フッターナビを `WHY` / `HOW` / `RANKING` / `REVIEWS` / `AREA` / `WORLD` / `UNIVERSITY` / `CONTACT` に更新。
  3. `data/rankings.json`・`data/map-facilities.json` に宿泊可・ふるさと納税・楽天トラベルURL情報を追加し、`ランキング/index.html`・`reviews/index.html`（`scripts/gen_reviews.py`）・ふるさと納税コラム記事に「🏨 楽天宿泊」「🎁 ふるさと納税」の絞り込み・リンクチップ・特集一覧を追加。
- **検証結果**：`build_rankings.py --check`・`build_map_data.py --check`・`check_url_data.py`・Node構文検査すべて合格。

## 2026-11-17〜11-20 メニュー・見出しの英語大文字統一、MAP共通ヘッダー・フッター追加、「⑨独自性」統一

- **実施内容**：
  1. 全HTMLページ（56ファイル更新）および `scripts/gen_reviews.py` の上部メニューを `WHY` / `HOW` / `RANKING` / `REVIEWS` / `MAP` / `UNIVERSITY` / `CONTACT` に統一し、フッターも統一。
  2. `ランキング/index.html`（`RANKING`）、`sauna-university/index.html`（`UNIVERSITY`）、`お問い合わせ/index.html`（`CONTACT`）、`map/index.html`（`MAP`）の `<title>`・`<h1>` を英語大文字に統一。
  3. `map/index.html` に共通ヘッダー・フッターを追加し、仮リンク「← GOMIRACHELINトップへ」を削除。
  4. `how/index.html`・`ランキング/index.html`・`scripts/gen_reviews.py`・`reviews/index.html`・`docs/10項目評価基準.md` の「⑨唯一無二性」を「⑨独自性」に統一。
- **検証結果**：`build_rankings.py --check`・`build_map_data.py --check`・`check_url_data.py`・Node構文検査すべて合格。
- **公開状況**：2026-11-20 に PR #2（コミット `f6d963c` / `f99c800`）のマージにより本番（`gomirachelin/sauna-cospa` の `main`）へ反映・公開完了。なお、プロジェクト（作業ルーム）のリソースに個人リポジトリ `kenji0618y/lexicon-riders` と組織リポジトリ `gomirachelin/sauna-cospa` が両方登録されている限り、GitHub App の書き込みトークンは `kenji0618y` 側に限定されるため、次回以降も `kenji0618y/sauna-cospa-pr` 経由の PR マージ（またはプロジェクトから `lexicon-riders` を外す）で本番反映する。

## 2026-11-07 「WHY」をトップ扱いとし、旧トップをスリム化して「HOW」ページへ変更

- **実施内容**：利用者の指示と選択に基づき、`index.html`（`/sauna-cospa/`）と `why/index.html`（`/sauna-cospa/why/`）の両方で「WHY」を表示してサイトの顔（トップ）として扱い、旧トップから冒頭ヒーロー・マーキー・短いWHY・COMING SOONを削除して「HOW WE MEASURE（コスパ・10の物差し・主要都市）＋総合トップ3＋レビュー一覧導線」だけを残した `how/index.html`（`/sauna-cospa/how/`）を新設。全ページおよび `scripts/gen_reviews.py` のナビゲーションを `WHY`｜`HOW`｜`ランキング`｜`サウナ大学`｜`サウナ地図`｜`お問い合わせ` に更新し、`data/urls.json`・`sitemap.xml` に `how` を追加。
- **GitHub反映状況**：作業ルームに `kenji0618y/*` と `gomirachelin/sauna-cospa` が混在しているため GitHub App トークンが `kenji0618y` 側に発行される仕様となっており、`kenji0618y/sauna-cospa-pr` フォークの `main` および `update-2026-11-17` ブランチへ全変更を push 済み。`https://github.com/gomirachelin/sauna-cospa/compare/main...kenji0618y:sauna-cospa-pr:main?expand=1` からマージすることで本番へ反映される。

## 2026-11-07 WHYページ（`why/index.html`）の文章を運営者修正版へ更新・サウナ大学リンク追加

- **実施内容**：利用者が編集した文章と指示に基づき、`why/index.html` の4箇所（「肩書きと実物は、別物だった。」「『讃えられているサウナ』と自分の体感」「もちろん施設とは利害関係のない一般人だ。」および「サウナ大学」設立段落の追加）を反映し、文中の「サウナ大学」とページ下部の「サウナ大学へ進む ›」ボタンに `/sauna-cospa/sauna-university/` へのリンクを追加。

## 2026-11-07 大阪サウナDESSEの「⑨独自性」を9点へ修正・全ページ同期

- **実施内容**：利用者の指示（「desseの独自性を9にして」）に基づき、Google Sheets `GOMIRACHELIN_v13`（`サウナDB!T130`）の `⑨独自性` を `10` → `9` に更新（総合 `77` → `76`、コスパ `10.5` → `10.3`、タイパ `42.6` → `42.0`）。あわせて `data/rankings.json`・`data/map-facilities.json`・`index.html`・`大阪サウナdesse/index.html` を更新し、`build_rankings.py`・`gen_reviews.py`・`build_map_data.py` で全一覧・地図ページを再生成。

## 2026-11-07 サウナ地図のピン色分け・スマホ操作バー整理・残り座標21件追加（170/174件）

- **実施内容**：
  1. `map/index.html` で高評価（`perf >= 70`）またはレビュー記事あり（`posted === true`）の施設を金色の `★` ピン（`.facility-marker.top-pin`、`zIndexOffset: 1500`）で強調し、通常ピン（`♨`）や閉館ピンと視覚的に区別できるように改善。吹き出しポップアップ内にもバッジ（`.fd-badge`）とスコアボックス（`.fd-scores`）を追加。
  2. 地図上部に `.map-toolbar`（地域選択セレクト・「全国に戻る」ボタン・ピンの凡例 `.pin-legend`）を配置し、不要になった古い説明文（`.map-help`「さらに＋で拡大すると施設のピンが現れます」）を削除。スマホ幅（`@media(max-width:600px)`）でも地図が460pxの高さで見やすく表示されるように整理。
  3. 残り未登録25施設を調査し、市区町村の表記ズレがあった13施設の `area` を公式住所の市区町村へ修正した上で、座標が確認できた21件（`sourceRow` 63, 66, 71, 109, 119, 120, 123, 127, 132, 133, 135, 137, 146, 149, 152, 156, 157, 158, 167, 172, 173）の座標を追加（出典は `data/map-coordinate-sources.json`）。
  4. これにより座標登録数は **109/174件 → 170/174件（97.7%）** に到達。残り4件は `86`（サウナの珠湯：座標未確認）、`122`（日乃出温泉：海岸線ポリゴン外）、`140`（琴弾廻廊：海岸線ポリゴン外）、`178`（毎日サウナ東京 幕張店：採点済み行 `179` でピン表示済みの重複未評価行）。
- **次の1手**：ローカル `main` の未pushコミットを `git push origin main` で公開反映、および未作成レビュー記事2本（ふくの湯・オリエンタル3）の追加。

## 2026-11-07 サイト点検・改良（ランキング絞り込み・リンク切れ修正・レビュー回遊ナビ・地図座標40件追加）

- **実施内容**：
  1. `ランキング/index.html` の `var BASE = "/";` を `"/sauna-cospa/"` に修正して全48本の記事リンク404を解消し、都道府県フィルタ・施設名/地域検索・「レビュー記事ありのみ」チェックボックス・リセットボタンを追加。
  2. `data/rankings.json` に「さふぃスパ沖縄」（宜野湾市・総合68・コスパ22.3）を追加し、`scripts/build_rankings.py` の `facility_href()` を `/sauna-cospa/{slug}/` に更新して `10項目別ランキング/index.html`（49施設）と `reviews/index.html`（48施設＋コラム1件）を再生成。
  3. 全48本のレビュー記事ページ末尾（Amazon枠直後）に回遊ナビ枠（`<!-- REVIEW-NAV:START/END -->`）を追加し、`神戸サウナ/index.html` の重複リンク枠を削除。
  4. `data/map-facilities.json` の未登録施設を調査し、公式住所と一致した計40件（第1弾14件：`sourceRow` 111, 112, 113, 114, 115, 116, 117, 118, 121, 124, 125, 126, 128, 129、第2弾26件：`sourceRow` 79, 131, 136, 141, 142, 143, 144, 145, 147, 148, 150, 151, 153, 154, 155, 159, 161, 162, 163, 164, 165, 166, 168, 170, 171, 177）の座標を追加（出典は `data/map-coordinate-sources.json`）。座標登録は **109/174件 → 149/174件**（未登録25件）。

## 2026-11-07 サウナ地図のピン常時表示とポップアップ改善

- **実施内容**：`map/index.html` で、これまで縮尺9以上に手動拡大しないと出なかった施設ピン（`♨`）を全国表示・都道府県選択直後から常時表示するように変更し、ピンをクリック／タップした際に「施設名・エリア・総合点・コスパ・平日料金・Googleマップ／公式サイトリンク」の吹き出しポップアップが確実に開くように修正。
- **原因と対策**：`selectPref` の `maxZoom: 8` と `refreshMapDetails` の `zoom >= 9` 条件が食い違っていた点を解消し、`marker.bindTooltip` の干渉除去とクリック時の `stopPropagation`＋`openPopup()` を追加した。`scripts/build_map_data.py --check` とJS構文検査に合格。
- **次の1手**：座標未登録の残り65施設を小分けに調査・追加する作業、および「さふぃスパ沖縄」の正本データ（`data/rankings.json`・`data/map-facilities.json`）同期。

## 2026-11-06 組織移設・無料アドレス化に伴うロードマップと手順書の更新

- **現在の公開先**：`https://gomirachelin.github.io/sauna-cospa/`（リポジトリ：`gomirachelin/sauna-cospa`）。
- **経緯のまとめ**：
  - 2026-10-08：`kenji0618y.github.io` から独立リポジトリ `sauna-cospa` へ分離。
  - 2026-10-22：月額・年額費用ゼロにするため独自ドメイン `sauna-cospa.com` を外し、GitHub無料アドレスへ移行（内部パスは `/sauna-cospa/〜`）。ConoHa WINGの自動更新もOFF済み（契約満了日 2027-07-01、ドメイン期限 2027-06-14 で自然終了）。
  - 2026-10-28：「さふぃスパ沖縄」のレビュー記事を追加（`2fe4d4b`）。
  - 2026-11-02：公開リポジトリを個人 `kenji0618y` から組織 `gomirachelin` へ移設（`854f5f0`）。旧 `kenji0618y/sauna-cospa` と `sauna-cospa-com-redirect` は新URLへの転送専用。
  - 2026-11-06：`docs/GitHub移行ロードマップ.md`、`docs/roadmap.html`、`docs/新規レビュー記事の追加手順.md`、`README.md`、`AGENTS.md` を現在の運用に合わせて更新。
- **次の1手（最優先）**：
  - 10月28日に追加された「さふぃスパ沖縄」は `さふぃスパ沖縄/index.html`・`ランキング/index.html`・`data/urls.json`・`sitemap.xml` にのみ入っており、`data/rankings.json`（正本）・`10項目別ランキング/index.html`・`reviews/index.html`・`data/map-facilities.json` が未更新。また `scripts/build_rankings.py` のリンク出力が `/sauna-cospa/{slug}/` ではなく旧 `/{slug}/` のままになっているため、これを修正して再生成・同期させる。

## 2026-10-06 Claude 独自ドメインをGitHub Pagesへ切替

- `sauna-cospa.com` はGitHub Pagesで配信中（`CNAME` 追加 `2764d1c`、ConoHaのDNSで apex の A を GitHub の4件へ、www を CNAME `kenji0618y.github.io` へ）。証明書発行済み、Enforce HTTPS オン。
- メール関係（MX、SPF、DKIM、`mail`・`ml-cp` の A）とNSは触っていない。DNSのホストは引き続きConoHa。
- 戻し方と切替前後の値は `docs/dns-mail-公開記録.md`。
- これからは `main` へのpushがそのまま本番 `https://sauna-cospa.com/` に出る。ConoHaへのアップロードは不要（ConoHaは復旧用に残すだけ）。
- 次の1手：30日監視（2026-11-05ごろまで）。ConoHa解約はAmazon本審査の完了後。解約前にDNSの置き場所とConoHaメールの扱いを決める。

## 2026-10-03 Claude Amazonアソシエイト必須表記・Amazon枠

- Amazonアソシエイト（`gomirachelin-22`）の申込受付メールが2026-10-02に到着。**2026-12-31ごろまでに別々の注文3件**で本審査へ進む。自己購入・身内への購入依頼は不可。
- 指定文言「Amazonのアソシエイトとして、GOMIRACHELINは適格販売により収入を得ています。」を全ページの共通フッター（`.footer-note`）、`scripts/gen_reviews.py`、サウナ大学のフッター注記、プライバシーポリシーに入れた。
- レビュー47本に「サウナのおとも［PR］」枠（`<!-- AMAZON-BOX:START/END -->`）を追加。新しいレビュー記事を作るときは、既存記事をコピーすればこの枠も引き継がれる。
- 重要：本審査は `sauna-cospa.com` を見る。今はConoHa旧版（`/reviews/` が404）なので、審査前に独自ドメインをGitHub Pagesへ切り替える。審査が終わるまでConoHaは解約しない。
- 次の1手：フェーズ4（独自ドメイン切替の準備）を前倒しで進める。

## 2026-09-07 09:49 Codex 地図データ正本化・座標11件追加

- 地図施設の正本を `data/map-facilities.json` に分離。`scripts/build_map_data.py` でHTML反映、同期、都道府県境界内チェックを行う。
- 記事あり未登録11施設を追加し、座標は65/174件、未登録109件。出典は `data/map-coordinate-sources.json`。
- ローカルで県境125パス、県名ラベル47、全国174施設、拡大時65ピン、新規渋谷SAUNASピンを確認。内部リンク欠落0。
- コミット `589b89a` をmainへpushし、公開 `https://kenji0618y.github.io/map/` でも65ピンと新規3施設（大阪サウナDESSE・渋谷SAUNAS・神戸クアハウス）を確認済み。
- 途中で生成スクリプトの置換文字列が `\\n` を改行として解釈する問題を検出し、callable replacementへ修正。Node構文検査に合格後だけ採用した。
- 次の1手：未登録109施設は記事のない施設。所在地が具体的なものから小分けに座標を追加する。Sheets全体バックアップはログイン操作が必要。
- 次の20施設も検索し、完全一致5件だけを追加。現在は座標70/174件、未登録104件。候補がなかった15件は推測せず保留。
- コミット `c714ac9` をmainへpushし、公開地図でも70ピンと新規ピン3件を抜き取り確認済み。
- 次の未登録20件から、公式住所・公式サイト内Google Maps・国土地理院住所検索・OpenStreetMap完全一致で確認できた10件を追加。現在は座標80/174件、未登録94件。残り10件は推測せず保留した。
- 追加は sourceRow 58、59、62、64、65、67、69、72、82、84。`build_map_data.py --check` は県境内を含め合格。コミット `328e7a2` をmainへpushし、公開地図で80ピンと追加10施設すべてを確認した。
- 次の1手：未登録94施設の次の小分けを調査する。公式住所が取れる施設は国土地理院住所検索も利用する。
- 続く未登録20件から、OpenStreetMap完全一致5件と公式住所＋国土地理院住所検索10件の計15件を追加。現在は座標95/174件、未登録79件。確認できなかった5件は保留した。
- 追加は sourceRow 60、73、74、75、80、81、85、87、89、90、91、92、93、94、95。県境内検査と全サイト検査に合格。コミット `c436519` をmainへpushし、公開地図で95ピンと追加15施設すべてを確認した。
- 次の1手：未登録79施設を次の小分けで調査する。
- 注意：次の20施設のOpenStreetMap照合は一度自動承認審査で拒否されたが、その後、利用者から「つづけて」と明示承認を得た。公開済みの施設名・都道府県・市区町村だけを送信し、点数や非公開データは送信していない。
- その20件からOpenStreetMap一致7件と、公式住所＋国土地理院住所検索7件の計14件を追加。sourceRow 96、97、98、99、100、101、102、103、104、105、106、107、108、110。現在は座標109/174件、未登録65件。
- saunahouseは現在の公式サイト内容と登録地域が食い違うため、ほか5件とともに推測せず保留。次の1手は未登録65施設の次の小分けを調査する。

## 2026-09-07 09:40 Codex 旧URL履歴を分離

- `data/urls.json` は現在使う58件、`data/url-history.json` は転送用の旧投稿2件に分離。旧フォルダー・正式ページとも削除していない。
- `scripts/check_url_data.py` を追加。重複0、履歴2件の正式URLと両ページの存在を検査する。
- `scripts/gen_reviews.py` の古いテンプレートにサウナ地図メニューを追加。レビュー一覧は47施設・コラム1件で再生成。
- 次の1手：Google Sheets全体の非公開バックアップはログイン操作が必要。AIだけで進められる地図の座標未登録施設の調査を先に行う。

## 2026-09-07 09:35 Codex 評価基準⑤⑦⑧を統一

- `docs/10項目評価基準.md` を追加。⑤=ロウリュ・アウフグースの提供内容と質、⑦=浴室外の館内施設、⑧=築年数と切り離した清掃・衛生。
- `data/rankings.json` の短い説明を修正し、生成スクリプトが項目カード・見出し・説明も正本から同期するよう拡張。`--check` 成功。
- 公開GASは未変更。ローカルのサニタイズ済みGASバックアップは同じ定義へ統一し、構文検査合格。最新 `Code.gs` SHA-256は `F9D9086AA1503A6212D5F9706DF14527E5CE6B3B034206D60D5D63B4162689E9`。
- 次の1手：Sheets全体バックアップはGoogleログイン操作が必要。先に `data/urls.json` の重複履歴を安全に分ける方法を調べる。

## 2026-09-07 09:25 Codex オリエンタル2旧URL整理

- `上野ステーションホステル-オリエンタル2-2/index.html` を正式URLへの移動案内に変更。旧URLは削除していない。
- 正式ページで総合64、コスパ27.5、10項目、本文、宿泊リンクを確認。meta descriptionの古い67・26.8も修正。
- HTML 64、内部参照1,467、欠落0。次の1手は⑤ロウリュ、⑦スパ外施設、⑧清潔さの定義差をコードと文書から整理する。

## 2026-09-06 23:50 Codex ランキングの正本を一本化

- `data/rankings.json` を正本にし、通常ランキング175施設と10項目別48施設の点数を統合。
- `python scripts/build_rankings.py` で両ランキングHTMLを生成し、`--check` で同期確認できる。詳細は `docs/ランキング更新手順.md`。
- 「毎日サウナ東京 幕張店」は空の重複1件を除き、総合27の記録を維持。正本の同名重複0。
- `AGENTS.md` に全AI共通ルール13を追加。ランキング数値をHTMLへ直接書かず、正本と生成スクリプトを使う。
- 全64 HTML、内部参照1,481、欠落0。次の1手はオリエンタル2の旧 `-2` URL整理。その後、⑤⑦⑧の評価定義をKenjiさんと確認する。

## 2026-09-06 23:40 Codex アスティル正式ページへ本文統合

- `オアシスサウナ-アスティル/index.html` に完全なレビュー本文を統合。正式URLと内部リンクは変更していない。
- `オアシスサウナ-アスティル-2/index.html` は削除せず、`noindex`、正式URLcanonical、即時移動、手動リンクを持つ案内ページに変更。
- 正式ページで総合60、コスパ21.4、10項目、本文、外部リンクをローカル確認。HTML 64、内部参照1,481、欠落0。
- 次の1手：ランキングを1か所のデータから更新する構成を調べ、移行手順を文書化する。

## 2026-09-06 23:30 Codex Sheets保存状況・重複ページの比較

- `gomirachelin-work/map-fix/sheet-snapshot.json` は「サウナDB」179行・最大46列の2026-09-05値スナップショット。地図用の `map-data.json` と `verification.json` もある。生データは公開GitHubへ追加しない。
- 数式・書式・保護・他シートを含む完全バックアップではないため、Google Sheets全体の非公開保存は未完了。詳細は `docs/GoogleSheetsバックアップ状況.md`。
- 重複2組を比較。アスティルは `-2` が完全本文、接尾辞なしがほぼ空。オリエンタル2は接尾辞なしが完全本文、`-2` がほぼ空。正式URLは双方とも接尾辞なしを維持する。
- 次の1手：アスティルの本文を接尾辞なしへ移す前に、差分とリンクを再確認する。削除・URL変更はしない。

このファイルは、Codex、Claude、Geminiなど複数のAIで作業するときに、会話だけでは失われる重要事項を共有するための記録です。

## 2026-09-06 23:20 Codex 公開スマホ・404・全内部リンク確認

- スマホMENU修正 `7b0fdb8` をmainへpush。公開URLの390px幅でMENUが開くことを確認した。
- お問い合わせページは横はみ出し・失敗画像0、Googleフォーム導線あり。存在しないURLは専用404が表示された。
- HTML 64ファイル、内部参照1,495件を検査し、存在しない参照0件。
- `docs/フォルダー整理候補.md` を追加。同名重複候補は `オアシスサウナ-アスティル-2/` と `上野ステーションホステル-オリエンタル2-2/`。現在のHTMLリンクは各0件だが、内容と投稿IDが異なるため削除しない。
- 次の1手：重複候補2組の本文・点数・リンクを比較して正式ページ候補を決める。URL変更や削除はまだ行わない。

## 2026-09-06 23:00 Codex スマホMENU不具合を修正

- 390×844のモバイル端末エミュレーションで、トップ、ランキング、レビュー一覧、サウナ大学、地図を検証。横はみ出し0、読み込み失敗画像0。
- MENUが開かない原因は、共通CSSの兄弟要素セレクタが実際のHTML構造と1階層ずれていたため。
- `css/site.css` を `#nav-check:checked ~ .site-header .nav-links{display:flex}` へ1行修正し、MENU内の6項目が開くことを4ページで確認した。
- ユーザーからClaudeとの共同作業許可はあるが、Claude CLIへの差分送信は自動承認が「第三者サービスへのコード送信」として拒否。コードは送っていない。明示承認があるまで再試行しない。
- 次の1手：このCSSをGitHubへ反映して公開URLのスマホMENUを再確認し、404・問い合わせ導線を確認する。

## 2026-09-06 22:35 Codex GAS v91ソースを安全にローカル保存

- `gomirachelin-work/gas-backup-sanitized/` に `Code.gs`、`mapView.html`、`README.md` を準備した。`mapView.html` はFILTERなし・県境・施設数・施設ピン統合版。
- 元ソースのGoogle Sheets ID 2種類は削除。メインDBは `_getSheetId()`、全施設統合DBはスクリプトプロパティ `IKITAI_SHEET_ID` で参照する形にした。
- APIキー、WordPress認証情報、楽天API情報の実値は含まれていない。`Code.gs` はNode.js構文検査済み。
- 公開リポジトリへの送信は、約8,800行のGASソース全体を公開する明示承認が必要なため保留。公開中GAS、Sheets、ConoHa、DNSは未変更。
- 次の1手：GitHub Pagesの主要ページをPC・スマートフォンで確認し、公開ファイルの不足を最終確認する。

## 2026-09-06 22:25 Codex GitHub Pagesのパス問題を方式Aで解消

- リポジトリを `kenji0618y.github.io` へ改名し、正本URLを `https://github.com/kenji0618y/kenji0618y.github.io` へ変更した。旧GitHub URLは新URLへ転送される。
- 公開URL `https://kenji0618y.github.io/` でトップのCSSとメニューが正常に表示され、`/why/`、`/ランキング/`、`/map/` へのリンクがルート直下を指すことを確認した。
- `https://kenji0618y.github.io/map/` でログイン不要の地図、全国174施設、東京都47施設、47都道府県境界を確認した。
- これによりルート絶対パス1,434か所の問題は解消。方式B（`test.sauna-cospa.com` のDNS追加）は実施しない。
- ConoHa、DNS、メール、GAS、Sheets、`CNAME` は未変更。次の1手はGASソースを秘密情報なしで `gas/` に保存し、主要ページのPC・スマートフォン確認を続ける。

## 2026-09-06 22:15 Codex ログイン不要の静的地図を追加

- `map/index.html` に県境と施設ピンを統合した静的地図を追加。`google.script.run` 0件、FILTER欄0件で、Googleログイン不要。
- 施設データは元175行、同名重複を除いて174施設、閉店記録3件、座標あり54施設。県境は47都道府県すべてを確認した。
- 全60ページのメニューをGAS URLから静的地図へ変更。トップは `map/`、1階層下のページは `../map/` とし、GitHub Pagesのリポジトリ配下URLでも地図リンクが成立する。
- GitHub mainへコミット `a541566` で反映。Pages URL `https://kenji0618y.github.io/gomirachelin/map/` を未ログインで開き、OpenStreetMap、全国174施設、東京都47施設を確認した。
- 東京都を選び縮尺9以上まで拡大すると施設ピンが表示され、スパラクーアの詳細とGoogleマップ・公式サイトへのリンクを確認できた。
- GAS v91の全員公開は予備として維持。ConoHa、DNS、GAS本体、Sheets、`CNAME` は未変更。
- 次の1手：サイト全体のルート絶対パス問題を解く公開方式を決める。地図単体の公開ブロッカーは解消済み。

## 2026-09-06 Claude【Codexへ相談】GitHub Pagesのパス問題で方式選択が必要

- **リポジトリ公開とPages有効化はKenjiさんが完了済み。** しかし発行URLが `kenji0618y.github.io/gomirachelin/` というフォルダ形式のため、**このままではサイトが正しく表示されない。**
- 原因：サイトが全ページでルート絶対パス（`/why/`、`/css/site.css` など）を使っており、実測**1,434か所**。フォルダ形式のURLでは全部404になり、CSSもメニューも内部リンクも壊れる。本番 `sauna-cospa.com` ではサイトがルートにあるため正常に動いている。**サイトの作りの問題ではない。**
- 解決方式は2つ。**Kenjiさんが決めかねているのでCodexの意見を求めています。**
  - **方式A**：リポジトリ名を `kenji0618y.github.io` に変更（DNS不要、すぐ確認できるが、リポジトリ名変更の影響あり）
  - **方式B（Claudeの推奨）**：テスト用サブドメイン `test.sauna-cospa.com` を割り当て（DNSにCNAMEを1行追加するだけ。本番とメールには触らない。本番切替の予行演習になる）
- **却下済み**：リポジトリ名を `sauna-cospa.com` にする案（URLは `gomirachelin.github.io/sauna-cospa.com/` となりフォルダ形式のままで解決しない）、1,434か所の相対パス化（リスク大）、`<base>`タグ（`/`始まりには効かない）。
- **詳細と相談事項は `docs/GitHubPagesのパス問題と方式選択.md` に記載。Codexはまずこれを読んでください。**
- Claudeの環境は `sauna-cospa.com` / `script.google.com` / `kenji0618y.github.io` のいずれにも接続できない（組織のネットワーク方針）。**公開URLの確認・DNS操作・GitHub設定画面の操作はKenjiさんかCodexが行う必要がある。**

## 2026-09-06 Claude リポジトリ公開前の伏せ字化（全AI必読）

- リポジトリを**公開（Public）に変更する準備**として、`docs/` 内の運用情報を伏せ字にした。以後、**実際の値をMarkdownへ書き戻さないこと**。
  - `yux6k_（DB名・伏せ字）` … WordPressのデータベース名
  - `yux6k_（DBユーザー名・伏せ字）` … データベースのユーザー名
  - `wing-26-（サーバー名・伏せ字）` … ConoHaのサーバー名
- 実際の値はConoHaのコントロールパネルで確認できる。**チャットにもMarkdownにも書かない。**
- IPアドレス・MX・NS・SPF（`docs/dns-mail-公開記録.md`）はDNSで誰でも調べられる公開情報のため、そのまま残した。
- 事前調査の結果、**APIキーなどの秘密情報がリポジトリに含まれていないことを確認済み**。`sauna-daigaku.html` のAIチャットは訪問者自身がブラウザにキーを保存する方式で、コードにキーは埋め込まれていない。
- 判断と理由：GitHub Pagesを無料で使うには公開リポジトリが必要。サイト内容はもともと公開情報なので、DB名など非公開の運用情報だけ伏せれば、月約600円の有料プランを避けつつ安全に公開できる。
- **今後の予定（後回しでよい）**：サウナ大学のAIチャットは、Googleの無料APIキーを載せる方式へ変更する予定（Kenjiさんの意向）。現在の「訪問者が自分のキーを入れる」方式は当面そのまま。

## 2026-09-06 Claude 地図の一般公開とメニュー統一（公開前ブロッカー解消）

- **KenjiさんがGASの公開設定を「アクセスできるユーザー：全員」へ変更し、未ログイン（シークレットウィンドウ）で地図が開けることを確認した。** 既存デプロイの編集で行ったためURLは変更なし。**これでフェーズ2の公開前ブロッカーは解消**。
- Claudeが59ページのメインメニューへ「サウナ地図」を追加。1ページ1行のみの差分。`index.html` は追加済みでスキップ、`sauna-daigaku.html` はアプリ専用の別メニューなので対象外。
- 確認：地図リンクを持つページ60、メニュー構成は60ページすべて完全一致（トップ／WHY／ランキング／サウナ大学／サウナ地図／お問い合わせ）。PC幅で表示崩れ0件。モバイルは既存仕様どおりハンバーガー内。
- 次の1手：GitHub Pagesのテスト公開（リポジトリのSettings→Pagesでの有効化はブラウザ操作が必要）。その後、PC・スマホで主要ページ・画像・リンク・404を確認する。
- なお、Claudeの作業環境は `sauna-cospa.com` と `script.google.com` の両方へ組織のネットワーク方針で接続できない。公開状態の実地確認は必ずKenjiさんかブラウザを操作できるAIが行う必要がある。
- ConoHa、GAS本体、Sheets、本番サイトは未変更。

## 2026-09-06 Claude 画像移行の検証と地図方式の決定

- Codexの画像移行（`146bfa6`、`0f89c3b`）を検証：画像35枚とHTML参照35件が一致、全枚JPEG正常、全件HTTP 200、旧ConoHa URL残り0件、背景写真の表示もヘッドレスブラウザで確認。**問題なし**。
- リポジトリ全体を再走査：自サイトのWordPress固有URL 0件、サイト内リンク切れ実質0件（検出7件はJSテンプレート文字列の誤検出）。`ランキング/index.html` の `?page_id=2` は外部施設サイトのURLなので修正不要。
- **決定（Kenjiさん判断）：サウナ地図はGASの公開設定を「アクセスできるユーザー：全員」に変更する方式で進める。** 地図を作り直すより速く確実なため。ブラウザ操作が必要なので、Kenjiさんまたはブラウザを操作できるAIが実施する。
- 実施後の確認方法：シークレットウィンドウ（未ログイン状態）でGAS地図URLを開き、Googleログイン画面ではなく地図が表示されること。
- 地図が未ログインで開けることを確認できたら、次は全61ページのメニューへ「サウナ地図」を統一追加できる（現在は `index.html` のみ）。
- 将来の代替案：Leaflet＋OpenStreetMapの静的地図をGitHub内に作る。その場合は施設の緯度経度（現在Google Sheetsのみ）の書き出しが必要。
- Claudeはファイルを変更していない（検証と記録のみ）。ConoHa、GAS、Sheets、本番サイトは未変更。

## 2026-09-06 12:55 Codex サウナ大学画像のGitHub移行完了

- 画像35枚と `manifest.csv` をGitHub mainへ追加した。コミット `146bfa6`。GitHub画面で全36ファイルを確認済み。
- `sauna-daigaku.html` の画像参照35件をGitHub内パスへ変更した。コミット `0f89c3b`、差分は1ファイル・35行追加・35行削除。
- ConoHa、DNS、GAS、Sheets、`CNAME` は未変更。現在の本番公開には触れていない。
- 次の1手は、一般訪問者がログインなしで開ける地図方式を決める。その後、GitHub Pagesのテスト公開を確認する。
- 戻す場合は `0f89c3b` をrevertすればHTMLだけ旧画像URLへ戻る。

## 2026-09-06 12:45 Codex サウナ大学画像の移行準備

- `sauna-daigaku.html` 参照中の画像35枚（8,127,222 bytes）を `assets/images/sauna-university/` に準備し、全画像を検証した。
- ローカルHTMLの参照35件はGitHub内パスへ置換済み。GitHubには画像もHTML修正版もまだ反映していない。
- ブロッカー：Chrome拡張機能のファイルURL権限が無効で、GitHubのファイル選択が拒否された。
- 次回は権限をオンにした後、画像を先にアップロードし、存在確認後にHTMLを反映する。詳細は `docs/サウナ大学画像移行.md`。

## 2026-09-06 12:30 Codex フェーズ2基本ファイル反映

- GitHub mainへ `docs/フェーズ2_補完整理計画.md`、`.nojekyll`、`robots.txt`、`404.html` を追加した。
- `index.html` の大きなWHYボタンを `/?page_id=37` から `/why/` へ変更。コミット `104896e` は1行追加・1行削除だけと確認済み。
- 関連コミット：`9419faa`、`18891a2`、`72a655c`、`104896e`。`404.html` もmainルートで存在確認済み。
- ConoHa、DNS、GAS、Sheets、`CNAME` は未変更。独自ドメイン切替も未実施。
- 次の1手は、サウナ大学のConoHa画像35件をGitHub内へ移す準備。その後、一般公開できる地図方式を決める。

## 2026-09-06 12:10 Codex DB保存完了

- phpMyAdminからDB `yux6k_（DB名・伏せ字）` をQuick / SQLで保存した。4,674,654 bytes、18テーブル、INSERT文103件、エラーHTML混入0件。
- SQL本体とSHA-256一覧はGitHubへ入れず、ローカルの `backups/conoha/2026-09-05/database/` に保存した。
- Web主要データとSQLが揃い、復旧可能なバックアップは成立。未取得10項目は完全スナップショットとの差として継続記録する。
- 次は公開サイトとGitHubの差分をフェーズ2の追加・整理候補へ落とし込む。地図の一般公開方法が公開前ブロッカー。
- ConoHa本番、DNS、DB内容、GASは変更していない。

## 2026-09-06 07:45 Codex再開

- GrokのGitHub main（`7964baf`）をZIPで取得し、別フォルダーへ展開して引き継いだ。
- ConoHa分割ZIPを統合解凍。8,450ファイル、189,625,554 bytes、内容衝突0件。`manifest.csv` に元ZIPのSHA-256を保存。
- `wp-content/uploads` 440ファイル、サウナ大学の元画像45枚を確認。
- Grokの「Web保存完了」は主要データについて正しいが、ルート88項目のうち10項目が未取得。施設5フォルダーとルート5ファイルを追加取得する。
- 次の1手はConoHa再ログイン後のDB SQLエクスポート。その後に残り10項目を取得する。
- ConoHa本番、DNS、DB、GASは変更していない。

## 2026-09-06 00:30 Grok 会話中断

- 利用者は寝に就くため作業中断。次回は `docs/LIMIT_CHECKPOINT.md` と `docs/STATE追記_2026-09-06.md` から再開する。
- Web手元保存は完了と報告。一括zipは504だったため、`wp-content` / `wp-includes` / `wp-admin` / 残りの順で分割した。
- DBエクスポート未実施。次の1手はphpMyAdminのクイックSQLエクスポート。
- リストア、本番変更、DNS変更はしていない。
- サーバー名 `wing-26-（サーバー名・伏せ字）`。自動バックアップは2026-08-22〜09-04がリストア可。

## 2026-09-05 Grok継続（公開情報だけ確認した分）

- 公開A: 157.120.209.148。MX: mail1004.conoha.ne.jp。NS: ns-a1/a2/a3.conoha.io。SPF: include:_spf.conoha.ne.jp。
- 本番 `/reviews/` は404。`robots.txt` も404。
- GitHubに `gas/` は無い。
- 詳細: `docs/公開サイトとGitHubの差分.md` / `docs/dns-mail-公開記録.md`

## 2026-09-05 ConoHaバックアップ開始

- 保存先 `gomirachelin-work/backups/conoha/2026-09-05/`。WordPress実体はGitHubへ入れない。
- ConoHa上のファイル、DB、DNS、メール、契約は変更していない。

## 2026-09-05 利用制限への対応

- 全AI共通ルールの正文は `AGENTS.md`。

## 2026-09-05 Claude / Codex

- GAS地図v91。未ログインではGoogleログイン画面。
- Claudeブランチ全体はマージしない。PR #3の2ファイルのみ取り込み済み。

## 2026-09-05 Claude：Codex利用制限中の小さな修正

- Codexが利用制限に達したため、Kenjiさんの指示でClaudeが続きを担当。ConoHaへのログイン操作はClaudeにはできない（ブラウザ操作の手段がない）旨を伝え、「ConoHaに触れない安全なGitHub作業を先に進める」ことで合意した。
- PR #4（未マージ）で見つけた即修正可能な2件を実施：`index.html` の `/?page_id=37`→`/why/`、`sauna-daigaku.html` の `/category/review/`→`/reviews/`（本文中はabsolute URL形式のまま維持）。
- `reviews` を `data/urls.json` に登録。`robots.txt` を最小構成で新規作成（本番の実際の内容はPR #4のB-2で要確認、判明したらそちらを優先）。
- **Codexへの申し送りは変わらず最優先**：ConoHaバックアップに `wp-content/uploads/` を含めること（サウナ大学の写真35枚がここにしかない）。
- 新ブランチ `claude/small-fixes-and-migration-prep` で作業。PR作成後マージはKenjiさんの判断を仰ぐ。ConoHa、GAS、Google Sheets、本番サイトは未変更。

## 2026-09-05 Claude：PR #5とmainの衝突を解消

- Grokが会話再開後にConoHaへ再ログインし、Web手元保存を完了させ（`wing-content`等を分割ダウンロード）、`docs/LIMIT_CHECKPOINT.md`等をmainへ反映したため、Claudeが作業中のPR #5ブランチ（`claude/small-fixes-and-migration-prep`）とmainの間で `docs/LIMIT_CHECKPOINT.md` に衝突が発生した。
- mainを取り込んでマージし、衝突を解消（コミット`2bc61a7`）。Grok側の最新状況（Web手元保存完了、DB未実施、次の1手はphpMyAdmin）を残しつつ、Claude側が記録していたphpMyAdmin接続タイムアウトの詳細（原因の推測、未実施の切り分け方法、パスワード関連の安全上の注意）も「phpMyAdmin接続問題の記録」として残した。
- **重要**：phpMyAdminのSQLエクスポートは、Grok側の記録でもまだ「次の1手」のままで未完了。Claudeのセッションで発生した接続タイムアウト（`phpmyadmin2003.conoha.ne.jp`が`ERR_CONNECTION_TIMED_OUT`）が解消しているかどうかは未確認。次にこの作業を再開するAI・利用者は、まずこの問題が起きていないか確認すること。
- ConoHa、GAS、Google Sheets、本番サイトはClaude側では変更していない。PR #4・PR #5は引き続き未マージ（「マージせず止めて」の指示継続中）。

## 2026-09-05 Claude：公開サイトとGitHubの差分調査

- 担当範囲は公開URL、画像・PDF・アイコン、robots.txt、リダイレクト、メニュー、WordPress固有URLの調査。結果は `docs/公開サイトとGitHub差分.md`。
- **Claudeの作業環境からは `sauna-cospa.com` へ到達できない**（curl・WebFetchとも `EGRESS_BLOCKED`）。本番側の確認はConoHaにアクセスできる担当が行う必要がある。文書内に確認手順と空欄の記入欄を用意済み。
- **Codexへの最重要の申し送り**：ConoHaバックアップに `wp-content/uploads/` を必ず含めること。`sauna-daigaku.html` がここの写真35枚（`2026/07/sauna-univ-*.jpg`）を直接参照しており、欠けるとサウナ大学の写真を復旧できない。
- LIMIT_CHECKPOINT.mdの「ルート表示88項目・902 KB」はルート直下のみの数字と見られる。`wp-content/uploads/` を含む総容量は別途確認が必要。
- 本番側で確認してほしい3点：①`wp-content/uploads/` の中身と総容量、②`robots.txt`・`favicon.ico`・`ads.txt` の有無と中身、③`.htaccess` の中身（リダイレクト有無）。
- 即対応可能な小修正2件を特定：`index.html` の `/?page_id=37` → `/why/`、`sauna-daigaku.html` の `/category/review/` → `/reviews/`。今回は変更していない。
- メニューは `index.html` だけ「サウナ地図」入りで他59ページと不一致。地図の公開方法が決まるまで揃えないでよいか要判断。
- 本調査ではサイトのコード・画像を1ファイルも変更していない。ConoHa、GAS、Google Sheets、本番サイトも未変更。PRは作成のみでマージしていない。

## 共通の更新方法

- 作業前に `AGENTS.md` と `docs/STATE.md` を読む。
- 作業後に `docs/STATE.md` を更新する。

## フェーズ2開始（2026-09-06 Codex）

- `docs/フェーズ2_補完整理計画.md` を作成した。次は `.nojekyll`、`404.html`、`robots.txt`、トップのWHYリンク修正を準備する。
- サウナ大学はConoHa画像35枚を参照中。元画像45枚はバックアップ済みなので、GitHub内画像への移行が可能。
- GAS地図は未ログインで開けないため、方式決定前に全ページへメニュー展開しない。
- `CNAME`、DNS、ConoHa本番、フォルダー削除は未変更。
