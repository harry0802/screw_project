# 01 — Nuxt UI 安裝與色彩 token 橋接

**What to build:** `work/` 專案裝上 Nuxt UI v4（`@nuxt/ui/vite` + `@nuxt/ui/vue-plugin`），並把既有 `_primitives.scss` 的 `$design-tokens`（唯一色彩 SSOT）映射進 Nuxt UI 的 `--ui-*` 語意 token，讓一個最小的 Nuxt UI 元件（如 `UButton`）能在 sandbox 頁面正確顯示現有品牌色。這張票是後續所有票券的地基，本身不動任何業務畫面。

**Blocked by:** None — can start immediately.

**Status:** done

**流程備註：** 整個遷移（本票起）在獨立 feature 分支上進行，不直接改 main；分支只在票 11（整合回歸）驗證過關後才合併回 main，避免遷移期間任何中間狀態影響到正式環境。分支：`feature/ui-migration-tailwind-nuxtui`（於 `work/` 自己的 git repo 內，非外層 docker-test repo）。

- [x] `vite.config.js` 加入 `@nuxt/ui/vite` plugin；`main.js` 註冊 `@nuxt/ui/vue-plugin`
- [x] 建立 `app.config.ts`，作為 Nuxt UI 主題設定檔（取代未來會被移除的 `presets/bootstrap.ts`）
- [x] `_primitives.scss` 的 `$design-tokens`（`color-primary`、`color-destructive` 等）透過 `app.config.ts` 或 CSS variable override 映射進 `--ui-primary` 等 Nuxt UI 命名，不建立第二套色票來源
- [x] Sandbox 頁面（`src/views/Sandbox.vue`）放一個 `UButton` 或等效元件，肉眼確認顏色與現有品牌主色一致
- [x] `npm run build` 通過，確認 Nuxt UI 與現有 Bootstrap/PrimeVue 依賴共存不衝突（本階段尚未移除舊依賴）

**實作備註（供後續票券參考）：**

- `@nuxt/ui/vite` 的 `ui()` plugin 帶自己的 `autoImport`/`components`（unplugin-auto-import / unplugin-vue-components），與專案既有設定會打架，本票用 `ui({ ui: appConfig.ui, autoImport: false, components: false })` 關掉，元件一律手動 `import UButton from "@nuxt/ui/components/Button.vue"`。
- **standalone Vue + Vite 模式下，Nuxt UI 官方「色名（如 `primary: "blue"`）→ 自動產生 `--ui-color-primary-{50..950}` 色階」的機制完全不會運作**（`#build/ui.css` 這個虛擬檔案只有真正的 Nuxt 專案才會被產生/解析，standalone 模式下這個 `@import` 直接被靜默忽略）。已用 build 產物實測驗證：不覆寫的話 `--ui-color-primary-*` 全部不存在。
  - 修法：`_primitives.scss` 新增 `ui-shade-scale()` Sass function，從 `$design-tokens` 既有單一 hex 值用 `scale-color()` 數學推算出完整 50–950 色階，寫進 `--ui-color-{primary,success,warning,error}-*`，`--ui-primary` 等扁平變數再指向各自的 500 色階。基準色仍是 SSOT 原值，衍生色階不算第二套色票來源。
  - `app.config.ts` 裡的 `ui.colors.*`（如 `primary: "blue"`）在 standalone 模式下其實是死設定、不生效，留著只是文件用途／未來若搬進真正的 Nuxt 專案時的相容性，不要誤以為它在改變畫面。
- Bootstrap 的 CSS 沒有用 Cascade Layer 包裝，會無條件贏過 Tailwind/Nuxt UI 已分層的 utilities（不分特異性、不分宣告順序——CSS Cascade Layers 規則：未分層規則永遠贏過任何已分層規則）。已將 `bootstrap.css`／`bootstrap-vue-next.css` 從 `main.js` 移到 `design-system/styles/nuxt-ui.css`，用 `@import "..." layer(bootstrap);` 包裝，且 `bootstrap` 是全站第一個被提及的 layer（= 最低優先權），讓後續票券的 Nuxt UI 元件不會被舊 Bootstrap 樣式蓋掉。這個 layer 包裝要等票 11 拔除 Bootstrap 依賴時一併移除。
