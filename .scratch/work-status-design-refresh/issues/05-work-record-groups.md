# 05 — 工作紀錄卡片化

**What to build:** 展開明細裡的「工作紀錄」區塊（`workGroupsFor` 依拆單分組產生的一組或多組小表格）換上卡片外觀，並補上零筆記錄時的空狀態。

1. 每組工作紀錄的標頭（目前是純文字的 `task-work-group-header`）改成 mockup 式卡片標頭：左側色條（用票 01 搬進 `design-tokens.css` 的 `--band-a~e`，只在同批次拆單數 >1 時套用，跟現有 `taskBandClassById` 邏輯一致）、圓角外框、標頭底色。只有 1 筆拆單時維持現狀（無色帶、扁平顯示）。
2. 某個拆單分組的工作紀錄為 0 筆時，不要顯示空表格，改成虛線框空狀態（提示文字＋按鈕），按鈕觸發現有的 `openBackfillModal(task, schedule)`（沿用既有函式，等於幫該拆單多開一個更直覺的補報工入口，不是新業務邏輯）。

底下工作紀錄表格本身（`workColumnsFor` 產生的 BTable，含拖曳排序、resize、inline 編輯、刪除、人員 modal 入口）功能與樣式規則沿用票 03/04 建立的表格視覺語言，不重新設計。

**Blocked by:** 01, 03

**Status:** done

- [x] 多拆單情境下，每組工作紀錄標頭顯示對應色帶的卡片外框，顏色跟「拆單狀態」表格（票 04）的色帶一致、對得起來——這部分先前 WIP 就已經做好（圓角外框、標頭底色、左側色條），這票沒有重做
- [x] 單一拆單情境下維持現狀（無色帶）——`group.task` 為 null 時不套 `task-work-group` class，本來就是
- [x] 某拆單工作紀錄為 0 筆時顯示空狀態框，按鈕點擊會開啟補報工 Modal 並帶入正確的 `task`/`schedule`（單一拆單情境用 `schedule.tasks[0]`，多拆單情境用 `group.task`）
- [x] 工作紀錄表格本身的拖曳排序、resize、inline 編輯、刪除、人員 icon 功能全部維持原樣（沒有動到，只是外面包了 `v-if/v-else`）

**Note:** 這票實際新增的東西只有空狀態（`.task-work-group-empty`）。卡片外觀（圓角/色條/標頭底色）發現在動手前就已經是既有 WIP 的一部分，不是這票做的，checklist 照實際狀況打勾但備註來源。
