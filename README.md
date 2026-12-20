# 我的召會生活（my-church-life）

整合七個 LINE 建立平台的統一登入與個人總覽入口（包含 LINE 活動行事曆）。

- **正式網址**：https://my-church-life.pages.dev/
- **LIFF 入口**：https://liff.line.me/2012412693-K2VCP44U
- **LINE Login Channel ID**：`2012412693`

## 專案結構

- `public/index.html`：線上最新部署前端頁面（含 LIFF `2012412693-K2VCP44U` 統一登入、七站資料總覽、活動行事曆區塊與原示範版模式）
- `functions/api/hub.js`：同源 `POST /api/hub`，並行查詢七站並處理跨站 CORS（保留原六站與 line-calendar 零更動）
- `functions/api/health.js`：`GET /api/health` 健康檢查
- `functions/_lib/platforms.js`：七站端點、篩選與連結正規化設定
- `tests/hub.test.mjs`：同源代理、健康檢查與前端整合測試（`npm test`）

## 部署

```bash
npx wrangler pages deploy public --project-name my-church-life --branch main
```

（部署時請保留專案根目錄的 `functions/`，Cloudflare Pages 會自動一併打包上傳。）
