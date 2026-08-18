# 03 — 掃描自動捲動定位

**What to build:** 每次掃描（不論解析成人員碼或工單碼）只要判定出一張「已進站」卡片（Ticket 02），畫面就自動捲動並置中到該卡片，操作員不用自己在卡片列表裡找。若同時有多張符合（少見的資料情況），只捲動到第一張。

**Blocked by:** 02

- [x] 新增掃描觸發訊號（例如每次 `usePrepareScanner.parseScan` 被呼叫時遞增的計數器），由 `usePrepare.ts` 維護、經 `PrepareNewOrderZone.vue` 往下傳給 `PrepareMainTable.vue`
- [x] `PrepareMainTable.vue` `watch` 這個訊號，每次變動時在目前算好的卡片清單（`isStationView` 的扁平清單 / 工單視圖攤平後的卡片，兩種版面都要涵蓋）裡找第一張 `actionType === "already-entered"` 的卡片
- [x] 找到符合的卡片時，對其 DOM 節點呼叫 `scrollIntoView({ behavior: "smooth", block: "center" })`；找不到則不動作
- [x] 卡片 DOM 節點透過既有 `v-for` 清單建立可依卡片 id 索引的 `ref`
- [ ] 人工驗證：掃一位員工卡、再掃他已在做的工單，卡片列表很多筆時畫面自動捲動並置中到「已進站」卡片；多人在場、或掃到的工單不是本人已進站時，不觸發自動捲動（環境限制未跑瀏覽器，靠 code trace 確認：`pendingScroll` 由 `scanSignal` 變動觸發，實際捲動延遲到 `allCards`（衍生自 `deriveCardAction` 的 `already-entered` 判定，內含多人在場即關閉判斷的邏輯）重新算出後才執行，且僅在 `actionType === "already-entered"` 有命中時才呼叫 `scrollIntoView`）
