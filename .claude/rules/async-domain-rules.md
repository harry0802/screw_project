---
globs: ["src/domain/**/*", "**/services/**/*", "**/composables/**/*"]
---

# 非同步分層與領域計算規範

## 三層分工

複雜非同步邏輯拆三層，主函數只做流程控制：

```
資料層  fetchXxx    → 只做 I/O，放 services/
驗證層  validateXxx → 純函數，不碰 I/O，可單獨測試
副作用層 executeXxx → 驗證通過後才執行
```

有依賴關係的請求序列執行，無依賴一律 `Promise.all` 並行；每層失敗附上 context 再 rethrow，方便定位出錯層。

## Result Pattern

禁止在同一專案混用 `throw` / 回傳 `null` / 回傳 `{ error }` 三種錯誤處理風格。統一用 `Result<T, E>` + `AppError` discriminated union：

```ts
type AppError =
  | { code: "NOT_FOUND"; id: string }
  | { code: "VALIDATION_ERROR"; message: string };
type Result<T, E = AppError> = { ok: true; data: T } | { ok: false; error: E };
```

queryFn 內用 Result 接收，驗證失敗才轉 throw 交給 TanStack Query 處理快取與重試——queryFn 邊界是唯一允許把 Result 轉 throw 的例外，其餘層級維持 Result 傳遞，不再另外 throw。

## 時間計算

禁止手算毫秒；`Date.now()` 需要時注入 `now` 參數（可測試性）；日期操作一律 `date-fns`/`dayjs`，不直接操作原生 `Date`；跨時區比較統一 UTC。

## 金額／公式計算

每個計算步驟拆獨立具名純函數，`computed` 只組合；需要明細用 breakdown 物件一次算全部欄位；避免 `+`/`*` 直接處理浮點數，改整數分位運算，或已安裝時用 `decimal.js`（未安裝優先用整數分位運算，不為此新增依賴）。
