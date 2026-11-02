# KPI 紀錄｜mes 前端（Vue 3 + TypeScript）－ 設計系統／QA／登入／產能檢討

> 期間：2026-09-09 ～ 2026-10-12｜作者：Harry
> 排班系統見 `02-mes前端-排班系統-KPI紀錄.md`。

---

## 1. 設計系統 facade 與 Nuxt UI／Tailwind v4 導入｜09-11 ～ 09-17、10-08

- **項目類型**：技術重構（架構）
- **核心動作**：安裝 Nuxt UI／Tailwind v4 工具鏈，建立與 Bootstrap 並存的 coexistence layer，並以 `Base*` facade 逐步汰換 Bootstrap-Vue
- **專業說明**：
  - 工具鏈導入（9 檔、+7,197／-2,055，10-08 又整合 +6,544／-2,123）。
  - Facade 元件分批：Button/Badge/Alert（#81）、Input/Textarea/InputNumber、Select/Combobox/DatePicker、Modal/Dropdown/Toaster、Card/DataTable＋sticky header（#83）；補 Accordion、RadioGroup 測試；BaseDropdown 型別擴充支撐分組選單（#185）。
  - 設計 token 修復：`tokens.css` 的 `@theme` 顏色根本沒被 Tailwind 編譯、完整橋接 `--ui-*` token 換掉殘留 Bootstrap 藍。
  - 以 `UApp` 包住根層提供 portal 目標與 Toaster 掛載點；關閉 Nuxt UI colorMode，避免系統深色模式讓時間欄位圖示消失。
  - 影響：漸進汰換，不必一次大改全站；後續頁面可共用 facade，維護成本下降。

## 2. 全站 BVN → Nuxt UI facade 遷移｜09-14 ～ 09-17

| 模組 | 內容 | 規模 |
|---|---|---|
| App shell | 頂部 BNavbar 換成側邊欄（#84）、layout 骨架改版（#94）、側欄 focus-visible ring、消除 CSS 變數 FOUC 黑條、即時時鐘 | — |
| maintain | WorkStatus.vue 遷移完成（#86） | 30 檔、+2,680／-2,556 |
| qa | 自主檢驗 SelfCheck/OptSelfCheck | 6 檔 |
| qa | NonconformityForm.vue（#88） | 10 檔、+1,085／-1,323 |
| schedule | Schedule.vue 遷入 modules/schedule/ | 13 檔 |
| old-erp | MoldRequisitionRecord.vue，**徹底移除 Bootstrap 依賴**（#91） | 13 檔 |
| login | Login.vue | — |

- 排程表加 `table-layout: fixed` 消除容器寬度變化的重排閃爍。
- 同步更新 `mes/CLAUDE.md` 反映遷移後架構（Nuxt UI、FSD、TanStack Query）。

## 3. 登入頁重新設計｜09-21、10-08
- 登入頁重做（18 檔、+3,223）：Nuxt UI＋吉祥物＋螺絲載入動畫；深色品牌重設計＋Motion One 動效（#95）；盾牌魔法陣啟動光效。
- 10-08 移植 Tailwind 登入頁（9 檔、+2,464）並補元件測試與 vitest 設定（Nuxt UI、jest-dom）。

## 4. QA／NCR（不合格單）改版｜09-22 ～ 09-24

- **項目類型**：功能開發
- **核心動作**：NCR 列表與彈窗全面改版（#99～#109）
- **專業說明**：
  - 列表改工具列＋快捷篩選＋分頁，取代年月手風琴（9 檔、+883）；彈窗式自訂顯示欄位；改用 Nuxt UI Table 引擎（#99，+618／-352）。
  - 表單：ConMas 連結獨立成欄（#100）、子表欄序調整（#104）、儲位別名（#101）、判定欄位卡片化＋簽名狀態唯讀（#102）、秤重累計總重量徽章＋製程站別卡片（#103）、展開列顯示後續追蹤／矯正預防／簽核（#105）。
  - 附件燈箱放大檢視器（#106）。
  - 彈窗改 **5-tab 導覽**（#109），判定分兩群（一般 vs CAPA 強調）、異常照片縮圖網格可移除。
  - `handleSubmit` 的 inline axios 搬進 service＋mutations 層（符合專案分層規範）。
  - 抽出 `qa/lib` 純函數庫（儲位別名、判定標籤、ConMas 子表排序）。
  - 文件：NCR 清單改版 PRD、研究筆記、ADR-0006、CONTEXT 詞彙。
  - 清理：移除 NCR popup 原型（-1,547 行）。

## 5. 維運小項
- WorkStatus 刪除改打 `work-amendment` 端點（#68）。
- 排程模組封存、下架路由與導覽（09-24）。
- vite dev server 轉發 `/uploads` 到後端。
- 更新自動產生的 components 與 backfill 驗證。

## 6. 產能檢討（#200～#204）｜10-12
- **項目類型**：功能開發
- **核心動作**：產能檢討月報前端三頁＋Excel 匯出
- **專業說明**：
  - 總表頁（#200，18 檔、+2,926）：顯示資料正確性提示（「—」、覆蓋率、進行中淡化、異常提示）。
  - 總覽與區頁（#203，15 檔、+1,016）。
  - **匯出 Excel：預覽＋下載，三張表照原 Excel**（#204，14 檔、+2,521）。
  - `ApiDayRow` 加 rest/holiday 日別與 note（#201）。
  - 真後端 E2E 情境測試（#200）。
  - 文件：產能檢討詞彙段與 ADR-0014～0017。
  - 影響：生管月報由人工 Excel 轉為系統產出，8 月數字與原 Excel 對帳差異為 0。
