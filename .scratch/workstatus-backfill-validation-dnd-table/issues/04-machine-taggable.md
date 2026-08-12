# 04 — 機台欄位改為可手動輸入（taggable multiselect）

**What to build:** 補報工 Modal 的機台欄位改用 `vue-multiselect` 的 `:taggable="true"` + `@tag` handler（使用者輸入的新值加進選項並選取），`:multiple="false"` 維持單選。選項來源維持現有 `machinesFor(schedule)`（依作業別分類），不額外處理/格式化顯示文字。機台清單很長時，使用者可直接打字輸入，不用在落落長的清單裡找。

**Blocked by:** None — can start immediately

**Status:** done

- [x] 機台欄位可從既有選項清單挑選（行為不變）
- [x] 機台欄位可直接手動輸入新值（清單內沒有的值），輸入後自動變成已選取狀態
- [x] 機台欄位仍為單選（`multiple: false`）
