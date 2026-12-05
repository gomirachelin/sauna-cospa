# AGENTS.md

## ⚠️ 重要：現在の公開先と CNAME に関する注意（2026-10-08〜11-02更新）

- **Do NOT add a CNAME to kenji0618y.github.io or gomirachelin/sauna-cospa. The public site is hosted at https://gomirachelin.github.io/sauna-cospa/ (repo: gomirachelin/sauna-cospa).**
- 2026-10-06 に `kenji0618y.github.io` へ `CNAME`（sauna-cospa.com）を足したところ、GitHubの仕様で同じアカウントのプロジェクトサイト（kekkon-roadmap・henshu-lock）まで `sauna-cospa.com/〜` へ転送され、結婚ロードマップの端末データとLINE通知が見えなくなった（公式：https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages ）。
- 2026-10-08 にサウナのサイト（GOMIRACHELIN）を別リポジトリへ分離し、2026-10-22 に月額・年額費用ゼロで運用するため独自ドメイン `sauna-cospa.com` を外して GitHub Pages の無料アドレスへ切り替えた（ConoHa WING 自動更新OFF済み）。
- 2026-11-02 に公開リポジトリを個人 `kenji0618y` から組織 `gomirachelin`（**https://github.com/gomirachelin/sauna-cospa**）へ移設した。現在の正式な公開URLは **https://gomirachelin.github.io/sauna-cospa/**（サイト内の内部パスは `/sauna-cospa/〜`）。
- 旧URLからの転送は専用リポジトリで維持している（`kenji0618y/sauna-cospa`・`kenji0618y/sauna-cospa-com-redirect`・`kenji0618y/kenji0618y.github.io`）。これら転送用リポジトリにサイト本体や外部スクリプト（GTM・解析など）を戻さないこと。

このファイルは、このリポジトリで作業するAIエージェントへの指示書です。

## 基本ルール

1. **作業を始めるときは、必ず `docs/STATE.md` を先に読むこと**
   - 現在のサイトの状態や進捗を確認してから作業を開始してください。

2. **利用者はプログラミング初心者なので、専門用語を避けて日本語でやさしく説明すること**
   - 専門的な用語や難しい概念はわかりやすい表現に噛み砕いて説明してください。

3. **作業のたびに `docs/STATE.md` を最新にすること**
   - 変更や作業を行った後は、必ず `docs/STATE.md` の内容を最新の状態に更新してください。

4. **何かを決めたら、理由を1行そえて `docs/STATE.md` に書くこと**
   - 判断や決定を行った場合は、その理由を1行で添えて記録を残してください。

5. **迷ったら勝手に決めず、利用者に質問すること**
   - 判断に迷う点や不明な点がある場合は、自己判断せず利用者に確認・質問してください。

6. **一度に大きく変えず、小さく進めること**
   - 変更は一度に大量に行わず、少しずつ段階的に進めてください。

7. **作業を終える前に、必ずMarkdownの引き継ぎ記録を更新すること**
   - 最低でも `docs/STATE.md` に、実施内容・変更ファイル・確認結果・公開状況・残作業を記録してください。
   - 方針を決めた場合は、決定と理由を同じ更新に含めてください。
   - コードや設定を変更したときは、対応するMarkdownも同じコミットに含めてください。

8. **このルールはCodex、Claude、Geminiなど、利用するAIすべてに共通です**
   - この `AGENTS.md` を全AI共通ルールの唯一の正文とします。各AI向けファイルには規則を複製せず、このファイルへの案内だけを書きます。
   - 各AIは最初にこの `AGENTS.md` と `docs/STATE.md` を読んでください。
   - 他のAIとの会話で重要な内容が決まった場合は、会話だけに残さず `docs/AI引き継ぎ.md` に要点を書いてください。

9. **外部サービスを変更した場合も記録すること**
   - GAS、Google Sheets、ConoHa、GitHubなどを変更したときは、公開URL、版番号、反映済みか未反映かを `docs/STATE.md` に書いてください。
   - 画面上で公開確認できていない変更を「公開済み」と書かないでください。

10. **予定や優先順位が変わったら全体ロードマップも更新すること**
   - `docs/GitHub移行ロードマップ.md` のToDoと現在地を更新してください。
   - 利用者向けの `docs/roadmap.html` も同じ内容へ更新し、MarkdownとHTMLの内容を一致させてください。
   - Markdownを詳しい記録、HTMLを一目で見るための画面として扱ってください。

11. **利用制限やコンテキスト不足が近いときは、作業より先に引き継ぎを保存すること**
   - 残り利用量が約20%以下、コンテキスト使用量が約80%以上、利用制限の警告が出たときは、新しい作業を始めないでください。
   - 正確な残量を確認できないAIは、外部サービスを変更した直後と長時間作業を始める前にチェックポイントを作ってください。
   - `docs/STATE.md` と `docs/LIMIT_CHECKPOINT.md` に、現在の作業、完了した操作、変更ファイル、外部サービスの状態、ブランチ・コミット・PR、未保存作業、次の1手、戻し方を書いてください。
   - 他AIへ渡す必要がある内容は `docs/AI引き継ぎ.md` にも追記してください。
   - 安全かつ短時間で可能ならMarkdownをコミット・pushしてください。できない場合もローカル保存を最優先してください。
   - 記録が終わるまで、公開、マージ、DNS変更、削除、大量編集を行わないでください。

12. **作業中も大きな区切りごとに記録すること**
   - 外部サービスの変更、PRの作成・マージ、公開、方針変更の直後に `docs/STATE.md` を更新してください。
   - セッション終了時だけにまとめて記録する運用は禁止します。突然停止しても、別のAIがMarkdownだけで再開できる状態を保ってください。

13. **ランキングの数字は1か所の正本から更新すること**
   - ランキングデータの正本は `data/rankings.json` です。順位や施設の数字をHTMLへ直接書き込まないでください。
   - 更新後は `python scripts/build_rankings.py` と `python scripts/build_rankings.py --check` を実行してください。
   - 詳しい手順は `docs/ランキング更新手順.md` を読んでください。
   - 10項目の意味は `docs/10項目評価基準.md` を正本とし、独自解釈で変更しないでください。

14. **現在URLと旧URL履歴を混ぜないこと**
   - 現在使うページ情報は `data/urls.json`、転送用に残す旧投稿情報は `data/url-history.json` に記録してください。
   - 旧URLのフォルダーは、外部リンクを守る転送ページなので削除しないでください。
   - URLを変更したら `python scripts/check_url_data.py` と `python scripts/gen_reviews.py` を実行してください。

15. **地図の施設・座標は正本JSONから更新すること**
   - 静的地図の施設データは `data/map-facilities.json` が正本です。`map/index.html` 内の配列を直接編集しないでください。
   - 更新後は `python scripts/build_map_data.py` と `python scripts/build_map_data.py --check` を実行してください。
   - 推測した座標は登録せず、施設名と所在地が一致する情報で確認してください。

16. **レビュー本文は、この非公開リポジトリに平文で書き、公開用の出力だけ暗号化すること**
   - 編集の正本は `gomirachelin/sauna-cospa-src`。公開サイトは `main` への push で `gomirachelin/sauna-cospa` の `main` が更新される。公開リポジトリを直接編集しない。
   - 暗号化されるのは施設レビューの「良い点」「惜しい点」と文章だけ。点数、施設名、エリア、料金、サウナ大学、ふるさと納税、HOW、WHY は公開のまま。
   - パスフレーズの値は、ファイル・ログ・README・会話のどこにも書かない。`REVIEW_NOTE_URL` と `ZEMI_NOTE_URL` は、購入先が決まるまで空のまま。
   - 公開前の検査は `node scripts/review-lock/build-public.mjs` と `node scripts/review-lock/verify-public.mjs`。本文が平文で残っていれば公開しない。
