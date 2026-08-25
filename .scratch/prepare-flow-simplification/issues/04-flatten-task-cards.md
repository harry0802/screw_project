# 04 — 資料攤平：一張卡片 = 一筆 Task

**What to build:** 把票 03 完成的卡片 UI，資料來源從「一筆 schedule 為一列、內部巢狀多個 task」換成「每筆 Task 各自攤平成一張獨立卡片」，操作員不用先展開一筆工單才能看到底下每張拆單各自的狀態與可執行動作，掃描一張多拆單工單時每張拆單都是獨立可見、獨立可操作的卡片。

**Blocked by:** 03（需要卡片 UI 元件已經存在，才能替換其資料來源）

- [x] `PrepareMainTable.vue` 內把現有 `pagedItems`/`transformSchedules` 算出的 `processedTasks` 用 `flatMap` 攤平成一個陣列，每個元素即一張卡片的資料來源，同時保留其所屬 schedule 的 `operation_number`/`ta_sfb001` 供卡片顯示（製程工序、批號欄位）
- [x] 移除「多拆單只看 `processedTasks[0]`、其餘顯示 `↓` 提示展開」的舊邏輯分支（票 03 卡片 UI 若還殘留這類分支一併清理）
- [x] `targetStageIds`/`collectTargetStageIds`/`getReworkStatus`/`isStationView` 等既有判斷邏輯本身不簡化，只是攤平後每筆卡片各自帶著自己算好的 `canEnter`/`canRework`/`reworkStatus`（透過 `deriveCardAction` 轉譯成單一動作）
- [x] 一張工單掃描篩選後通常筆數很少（多半個位數），確認攤平後不需要分頁/捲動骨架（票 03 已移除 `BasePagination`，這裡確認移除後行為仍正確）
- [ ] 人工驗證：掃描一張有多筆拆單的工單，每張拆單各自顯示成一張卡片（不再需要展開），批號格式為 `ta_sfb001-task_no`（多拆單時），製程工序正確對應 `STATION_CORE_NAME_MAP` 中文分類
