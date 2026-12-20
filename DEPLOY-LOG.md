# 部署紀錄（my-church-life）

## 整合第 7 站：LINE 活動行事曆（line-calendar）

- **變更內容**：
  - `functions/_lib/platforms.js`：新增第 7 站 `calendar`（LINE 活動行事曆，`https://line-calendar.pages.dev/api`，LIFF `2012412693-gxXVcDPK`），過濾未結束活動並正規化日期／時間／地點／回覆狀態與深層連結；`summarize()` 新增 `upcomingEvents` 與 `rsvpPending`
  - `functions/api/health.js`：`platforms` 更新為 `7`
  - `public/index.html`：更新為七個 LINE 平台入口、七站總覽，並新增「活動行事曆」區塊（顯示即將到來的活動、日期方塊、時間、地點、回覆狀態與「＋ 建立活動」「管理我的活動」快速按鈕）
  - `tests/hub.test.mjs`：補齊七站整合與優雅降級單元測試
- **Production Deployment ID**：待部署
- **其他 6 個 LINE 站更動**：無（0 修改、0 重新部署）

## 初次部署（六站整合）

- **部署時間**：2026-12-20 07:56 台北時間（2026-12-19 15:56 PST）
- **正式網址**：https://my-church-life.pages.dev/
- **LIFF 入口**：https://liff.line.me/2012412693-K2VCP44U
- **LIFF ID**：`2012412693-K2VCP44U`（Channel ID：`2012412693`，Size：`full`，Scopes：`openid`, `profile`）
- **Production Deployment ID**：`1b1a39f3-afcb-41c5-bb6b-50c690bbbc8e`
- **回滾版本 Deployment ID**：`c4c487e9-003d-451c-814c-28bccb5cfdcf`
- **原六站更動**：無（0 修改、0 重新部署，原功能與資料完全保留）
