---
globs: ["**/*.vue", "**/*.ts", "**/*.js"]
---

# 編碼風格規範

## AHA 原則

不要過早抽象。相同邏輯出現第三次、用例已穩定，才建立抽象；接受必要的重複優於錯誤的抽象。

## Push Ifs Up + Guard Clause

條件判斷推到呼叫者層級，讓函數本體專注單一職責。巢狀超過 2 層立即用 guard clause 早期 `return` 拆平，禁止為對稱保留多餘 `else`。

## Object Map 取代 switch

狀態/類型的分支查找一律用 `Record`／`as const` 物件取代 `switch`，新增 case 只加資料不動邏輯。

## Push Fors Down

優先設計批次版本，迴圈下沉到專門函數。只有 `break`/`continue`、效能敏感的單次遍歷、generator 才用 `for`，其餘：

- loop 內 `await` → `Promise.all`（需限流才封裝 `batchProcess`）
- filter+transform+收集 → pipeline（`filter().map().filter()`）
- 巢狀迴圈關聯配對 → 先建 `Map` 索引，避免 O(n²)
- flag 變數判斷 → `find`/`some`/`every`

## 函數複雜度

原則上單函數 ≤30 行、巢狀 ≤3 層；邏輯單一、拆分只會降低可讀性時不必硬拆。業務閾值一律具名常數，禁魔術數字（規則見 `.claude/rules/constants-and-magic-values.md`）。

## 註解

只在 WHY 不明顯時寫：隱藏約束、不變量、bug workaround、會讓人意外的行為。不寫 WHAT（好名字已表達），不引用當前 issue/任務編號。分類前綴：`//!` 重要警告、`//*` 關鍵說明、`//?` 待討論、`// TODO` 待辦。

## 延伸規則

- Vue 元件與 Composition API 規範 → `.claude/rules/vue-style-guide.md`
- 非同步分層、Result Pattern、時間／金額計算 → `.claude/rules/async-domain-rules.md`
