# 08 — 低風險模組替換：shared / core 基礎設施畫面

**What to build:** 共用元件與 App 層級的 BVN／Bootstrap 依賴改用 Nuxt UI／Tailwind。這批檔案分散在全站各處被引用，優先於業務模組（prepare/working）處理，確保底層元件先穩定。

**Blocked by:** 02、03、04、05、06 — design-system 批次 A-E 全部完成

**Status:** code-complete-pending-device-check（程式碼面已完成，剩最後一項需人工在實機/平板驗證，agent 無法執行）

- [x] `src/App.vue`：`BSpinner` 改用 `BaseProgressSpinner`（design-system）；`BOrchestrator` 保留未動，見下方備註
- [x] `src/modules/core/design-system/AppErrorDev.vue`、`AppErrorProd.vue`：移除 `BRow`/`BCol`，改用 Tailwind flex + 分數寬度（`w-10/12`/`w-8/12` 等）
- [x] `src/components/AppError.vue`：移除 Bootstrap utility class，改用 Tailwind + `var(--color-bg)` token
- [x] `src/components/KeyboardPad.vue`：移除 `form-control`/`form-label`，改用自訂 `.kb-input`/`.kb-label` scoped class（沿用 `BaseInput` 的 token 樣式），未直接套用 `BaseInput` 元件本身——simple-keyboard 需要綁定原生 `<input>`
- [x] `src/devtools/DevPanel.vue`：核查後本來就沒有 `btn`/`row` 等 Bootstrap class（已是自訂 `__dev-*` class），本票無需異動
- [x] `src/layouts/AuthLayout.vue`：`flex-shrink-0` 改為 Tailwind 慣用寫法 `shrink-0`
- [x] `src/modules/shared/components/PersonAvatar.vue`：移除 Bootstrap utility class，改用 Tailwind；`ScannerTrigger.vue` 核查後本來就無 Bootstrap 依賴，無需異動
- [x] `src/modules/shared/components/PwaInstallBanner.vue`：`BButton` 改用 `BaseButton`（design-system 封裝元件，非直接 import Nuxt UI `Button`，符合業務層邊界規範）；`--bs-*` 變數改用 design token；間距依 Bootstrap→Tailwind rem 換算對齊（如 `px-3`→`px-4`）
- [x] 排版、顏色、間距、44px 觸控邊界、focus ring 與遷移前一致 — `npm run typecheck`、`eslint --fix`、`vitest run`（313 tests）全數通過；code-review agent 覆核無發現
- [ ] 當天在實機/平板上跑過一次涉及這些共用元件的操作流程驗證（如錯誤畫面、PWA 安裝提示）— 需人工在現場設備執行，無法由 agent 完成

**實作備註（供後續票券參考）：**

- `BOrchestrator` 刻意保留在 `App.vue`，未依票面字面移除：`bootstrap-vue-next` 的 `useToast()` 目前仍是 prepare/working/selfCheck 等 10+ 個檔案唯一的 toast 實作（不在本票範圍），拔掉 `BOrchestrator` 會讓所有 `create()` 呼叫變成靜默無效果，是隱性功能回歸。已在 `App.vue` 加註解說明，待這批 `useToast` 呼叫遷移到 Nuxt UI toast 後，隨票 11（拔除 Bootstrap）一併移除。
