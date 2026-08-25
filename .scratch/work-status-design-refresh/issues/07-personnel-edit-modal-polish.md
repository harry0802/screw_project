# 07 — 人員編輯 Modal 視覺一致化

**What to build:** 獨立的「編輯人員」Modal（`personnelEditModal`，透過工作紀錄表格的人員 icon 按鈕 `openPersonnelEditModal` 開啟，目前是純文字 `<table>` 列出 `work_personals`）換成跟票 06 一致的頭像縮寫圓圈卡片列表樣式，讓兩處人員相關 UI 視覺一致。純外觀調整，`addWorkPersonnel`/`removeWorkPersonnel` 邏輯與 API 呼叫不變。

這張票是拆票時延伸出來的，grilling 過程沒有明確問到這個 modal 是否也要重繪——如果不需要，可以直接跳過，維持現狀。

**Blocked by:** 06（重用其頭像卡片樣式/元件）

**Status:** done

- [x] 「編輯人員」Modal 的已指派人員列表改成跟補報工 Modal 一致的頭像縮寫圓圈卡片樣式（重用 `.personnel-list`/`.personnel-row`/`.personnel-avatar` 等票 06 的 class，資料欄位改用這個 modal 自己的 `person.user_name`/`person.code`）
- [x] 新增人員（搜尋＋點選）、移除人員（`removeWorkPersonnel`）功能不受影響——只換了顯示的 `<table>` 改 `<ul>`，函式沒動
- [x] 「尚未指派人員」的空狀態文字維持

**Note:** 票 06 的 `--bf-*` CSS 變數原本只定義在補報工表單的 `.backfill-form` scope 裡，這個 Modal 沒有那層包裹會拿不到變數（樣式全部 fallback 失效），所以這票另外把已指派人員清單包了一層 `.backfill-form`（只借用它定義的 CSS 變數，不影響其他規則）。
