---
globs: ["src/**"]
---

# Feature Slice 專案架構規範

跨專案通用的前端架構心法，與技術棧、UI 套件無關。專案特有的目錄細節（UI 元件庫客製化、色彩系統等）另立專屬規則檔。

## 資料夾結構

以 `modules/` 為第一層功能切片：

```
src/
├── modules/
│   ├── core/            # 【純技術基底】跨模組共用基礎設施（無業務語意）
│   │   ├── api/          # API client、自動產生的型別（如有 codegen 工具）
│   │   ├── design-system/ # UI 元件庫客製化、色彩/樣式系統（無業務語意）
│   │   ├── composables/  # 純技術性共用 composable（優先用現成套件，套件沒有才自建）
│   │   └── lib/           # 全域 http client、query client 等基礎設施
│   │
│   ├── shared/           # 【跨模組業務共用】被 2+ 業務模組共用的業務元件或邏輯
│   │   ├── components/   # 有業務語意且跨模組共用的元件
│   │   ├── composables/  # 跨 feature 共用的業務流程邏輯
│   │   └── lib/ utils/
│   │
│   └── [feature]/        # 每個功能模組
│       ├── components/   # 該功能的 UI 元件
│       ├── composables/
│       │   ├── use[Feature]Query.ts     # 封裝查詢，確保回傳 data 有型別
│       │   └── use[Feature]Mutations.ts # 封裝寫入操作，確保 payload 有型別
│       ├── services/
│       │   └── api.ts    # 純粹發送 API 請求，標記 Request/Response 型別
│       ├── stores/       # 該功能的全域狀態（僅限前端 UI 狀態）
│       ├── lib/
│       │   ├── queryKeys.ts # Query key factory，集中管理所有 query key
│       │   ├── types.ts     # 模組專屬型別
│       │   └── schemas.ts   # 驗證 Schema（可與 types.ts 互相推斷）
│       ├── utils/
│       └── index.ts      # 唯一對外出口
│
├── views/                # 頁面組合層，不含業務邏輯
│   └── [Feature]/
│
└── router/
```

## 邊界規則

**`core/` vs `shared/` 區別：**

- `core/` — 純技術基底，無業務語意（http client、utils、design-system、query client）
- `shared/` — 有業務語意且被 2+ 模組使用
- 只被 1 個模組使用 → 留在該模組內部，不要預先搬去 `shared/`（AHA 原則：3+ 處重複、用法穩定才值得抽出去）

**`core/design-system/`（或等效 UI 客製化目錄）限制：**

- 樣式/色彩系統禁止業務層直接 import，必須透過該模組的 `index.ts` 門面
- 封裝元件無業務語意，props 只接受原生 HTML 語意（variant、size、disabled），禁止接受業務 ID 或業務狀態型別
- 不是業務層使用 UI 套件的唯一入口——業務元件可以直接使用 UI 套件並局部客製化，符合 AHA 原則才值得回頭抽成共用封裝元件

**`lib/` 型別來源決策樹：**

0. API Request/Response 結構？
   - YES → 優先用型別產生工具（如 OpenAPI Generator）自動產生，禁止手寫
1. 需要 runtime 驗證？（表單、使用者輸入）
   - YES → 寫 Zod（或等效 schema 工具）schema 放 `lib/schemas.ts`，型別用 `z.infer<>` 推斷
2. 以上都不是（純 UI 狀態、utility type、enum）
   - 放 `lib/types.ts`

```ts
// ✅ lib/schemas.ts
export const CreateOrderSchema = z.object({
  productId: z.string().min(1, "必填"),
  quantity: z.number().min(1).max(999),
});
export type CreateOrderForm = z.infer<typeof CreateOrderSchema>;

// ❌ 禁止：表單型別用 interface 手寫，沒有 runtime 驗證能力
interface CreateOrderForm {
  productId: string;
  quantity: number;
}
```

**模組對外出口（facade）：**

```ts
// modules/feature-order/index.ts

// ✅ 允許 export
export { default as OrderList } from "./components/OrderList.vue"; // 對外使用的穩定元件
export type { OrderSummary } from "./lib/types"; // 明確設計為跨模組使用的型別

// ❌ 禁止 export 內部實作細節
// export { useOrderQuery } from './composables/useOrderQuery'  // 內部 query composable
// export { useOrderStore } from './stores/orderStore'          // store instance
// export { CreateOrderSchema } from './lib/schemas'            // schema 細節
// export { formatOrderDate } from './utils/format'             // 私有 helper
```

## 職責分層（嚴格遵守）

- `views/`：只組合元件，不寫業務邏輯、不呼叫 API。允許少量頁面級 reactive state（route params 映射、UI 切換）；若出現複雜 watch、computed 或過多狀態，抽至對應 feature `composables/`
- `components/`：只負責 UI 呈現，接收 props，emit 事件
- `composables/`：放業務流程邏輯、初始化、watch、computed
- `stores/`：放跨元件共用的響應式狀態（僅限前端 UI state）
- `services/`：放所有 API 呼叫，不直接在 component 或 view 使用 http client

## 命名慣例

- 元件：PascalCase，`[Feature][Description].vue`
- Composable：camelCase，`use` 開頭
- Store：camelCase，`use` 開頭 + `Store` 結尾
- Service：固定命名為 `api.ts`，放在各 feature 的 `services/` 目錄下

## 禁止事項

- 不在 `views/` 直接呼叫 API 或寫業務邏輯；狀態或流程複雜化就抽到 `composables/`
- 不跨模組直接 import 另一個模組的內部檔案（必須透過 `index.ts`）
- 不直接 import 另一模組的 composable 或 store；跨 feature 業務共用邏輯 → 移入 `shared/composables/`；純技術能力 → 才可放 `core/composables/`
- 不主動呼叫另一模組的 API 去同步資料；需要通知重新取資料 → 透過查詢層的 cache invalidation 機制

## 資料流與伺服器狀態管理

**API 呼叫鏈：**

```
View → composable（查詢層） → service（http client） → API
```

**伺服器狀態管理工具（TanStack Query 或等效）：**

- 接管所有 API 請求的 loading、error、快取與背景重試
- 禁止在 composable 裡自行 `ref(null)` + `try/catch` 管理 API 狀態
- Query 封裝於 `use[Feature]Query.ts`，Mutation 封裝於 `use[Feature]Mutations.ts`
- API 錯誤統一在 `onError` 回呼中處理；View 層不自行 try/catch
- 所有 query key 必須集中定義於 `lib/queryKeys.ts`；禁止在 `views/`、`components/`、`composables/` 中直接寫 inline 字串 query key

**全域 store：** 只存放 client/UI state（主題切換、側邊欄收合、tab、modal、wizard step、filter UI、未提交的表單草稿）。禁止將 API response 作為主資料來源長期存放；server state 一律由查詢層管理。

## 歷史遺留檔案原則

既有歷史遺留檔案（非本次任務範圍）維持現狀，不隨手重構；重構要作為獨立、明確範圍的任務進行。所有新增檔案一律使用當前專案的技術棧慣例（如 TypeScript）。
