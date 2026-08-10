# 01 — 站別 SSOT 與部門名稱正規化比對

**What to build:** 一份「站別代碼 → 中文核心字」的唯一事實來源（SSOT），涵蓋目前 ERP 真的有資料、下拉選單實際會顯示的 5 個站別代碼（`A01` 打頭、`B01` 夾尾、`C01` 輾牙、`E01` 割尾、`H01` 滲碳熱處理）。這份表以 `prepare.station.<站別代碼>` 命名的 i18n key 存在，寫入全部 5 個 locale 檔（`zh-TW` Master Schema + `en-US`/`vi-VN`/`id-ID`/`th-TH` 直接提供翻譯文字，不走 `export:locales`/`gen:locales` 校對流程）。同時新增一個不依賴任何 I/O 的純函式：輸入人員的 HR `department_name`（例如「輾牙組」），去除結尾的「課」或「組」字取得正規化核心字，再對照 SSOT 表找出對應站別代碼；找不到則回傳「無比對結果」，不拋錯。這張票不涉及任何畫面或 composable 串接，純粹是可被獨立單元測試驗證的邏輯與文案基礎建設。

**Blocked by:** None — can start immediately

**Status:** done

- [x] `prepare.station.<代碼>` 系列 i18n key（5 筆）寫入 `zh-TW`/`en-US`/`vi-VN`/`id-ID`/`th-TH` 五個 locale 檔，且不包含 `MACHINE_FILTER_MAP` 裡查無 ERP 資料的另外 4 個代碼（`001`/`002`/`00E`/`00D`）
- [x] 部門名稱正規化＋站別比對純函式：輸入「輾牙組」正確比對到對應站別代碼
- [x] 「輾牙課」與「輾牙組」比對到同一站別（課／組互換視為同一站）
- [x] 完全對不到任何已知站別時回傳「無比對結果」，不拋錯
- [x] 空字串／`null` 部門名稱時不拋錯，回傳「無比對結果」
- [x] 該純函式的單元測試不需要 MSW／不需要掛載 Vue 元件（參照 `sanitizeTiptopKeyword.test.ts`、`removableWorkstations.test.ts` 風格）

## Comments

實作完成：
- SSOT 新增於 `work/src/modules/prepare/lib/constants.ts`：`STATION_CODES`、`STATION_CORE_NAME_MAP`（緊鄰既有 `MACHINE_FILTER_MAP`）
- 純函式於 `work/src/modules/prepare/utils/departmentStationMatch.ts`：`normalizeDepartmentCoreName` + `matchStationCodeByDepartmentName`，「無比對結果」以 `null` 回傳（型別安全，非拋錯，非魔術字串）
- 單元測試 `departmentStationMatch.test.ts`，風格比照 `sanitizeTiptopKeyword.test.ts` / `removableWorkstations.test.ts`，10 個測試全過
- 五語系 `prepare.station.*` key 已直接寫入（依票面指示略過 export/gen:locales 流程）
- `npx vue-tsc --noEmit`：新增檔案無型別錯誤（既有 73 行錯誤為修改前既存，不相關）
- `npx vitest run`：全專案 105 個測試全過
- code-review：無發現
