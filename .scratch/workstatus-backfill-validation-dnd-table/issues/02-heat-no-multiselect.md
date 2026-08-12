# 02 — 爐號合法清單複選（A01）

**What to build:** A01 站別開啟補報工 Modal 時，呼叫既有的 `GET /tiptop/available-heat-no?work-order-no={sfb01}`（`sfb01` 從 schedule 資料取得），把回傳清單作為爐號欄位的合法選項來源；爐號欄位改為 `vue-multiselect`（`multiple: true`），結構上使用者只能從清單內複選，不可能選到不合法的值。清單為空或還沒查到資料時，欄位下方顯示明確提示文字（例如「查無這張工單的合法爐號」）。

另外拆出一個小的純函式 `isHeatNoAllowed(heatNo, heatNoList)`（case-insensitive 比對），供 Vitest 涵蓋這條規則本身的正確性，即使 UI 層是靠 multiselect 選項本身限制輸入。

這張票承接 01 已經預帶進表單的 `fine_drawn_heat_nos` 值，把該欄位從純輸入改成有選項限制的 multiselect。

**Blocked by:** 01 — 補報工預設值：起訖時間 + 精抽工單/爐號自動帶入

**Status:** done

- [x] `isHeatNoAllowed(heatNo, heatNoList)`：完全比對回傳 true
- [x] `isHeatNoAllowed(heatNo, heatNoList)`：大小寫不敏感比對回傳 true
- [x] `isHeatNoAllowed(heatNo, heatNoList)`：清單為空回傳 false
- [x] `isHeatNoAllowed(heatNo, heatNoList)`：`heatNo` 為 null/空字串回傳 false
- [x] A01 站別開啟補報工 Modal 時會呼叫 `GET /tiptop/available-heat-no` 並把結果當作爐號 multiselect 選項
- [x] 爐號欄位為 `vue-multiselect multiple`，使用者只能勾選清單內的值
- [x] 合法爐號清單為空時，欄位下方顯示提示文字
- [x] 01 預帶進來的 `fine_drawn_heat_nos` 值能正確反映在 multiselect 已選狀態
- [x] Vitest 涵蓋上述 `isHeatNoAllowed` 情境
