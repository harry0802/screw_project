---
globs: ["**/*.vue", "**/*.ts", "**/*.js"]
---

# ⚙️ 全域領域配置與魔術變數驅逐規範 (Global Domain Config & Constants)

本專案（及所有子模組）嚴格禁止在任何業務邏輯核心、Composable、API 請求鏈、或視圖層（Template / JSX）中出現硬編碼（Hardcoded）的魔術字串（Magic Strings）與魔術數字（Magic Numbers）。

## 🚨 1. 全域攔截與架構防禦條款 (Scaffold Restraints)

任何新專案或擴充功能在設計與重構時，必須嚴格遵守以下三點「配置化」原則。Claude 在生成代碼前必須自動以此進行攔截檢查：

### 條款 A：狀態碼與核心業務代碼 (Status & Business Codes)

- **禁止行為**：嚴禁直接在代碼中出現如 `'Y'`, `'P'`, `'I'`, `'N'` 或 `0`, `1`, `2` 等缺乏語意的裸露字串/數字進行狀態、類型、權限、渠道或等級的比對。
- **標準作法**：必須統一收攏至該模組/專案的獨立配置層（如 `lib/constants.ts`），建立具備自解釋能力的唯讀物件，作為單一事實來源 (SSOT)。

### 條款 B：特殊業務分支與代號 (Special Case Operations)

- **禁止行為**：禁止在邏輯判斷或視圖層中，直接使用特定製程、客戶、產品或特例代號字串（如 `'A01'`, `'VIP'`, `'INTERNAL'`）來硬編碼切換計算公式或 UI 顯示特例。
- **標準作法**：必須將其抽象化為具備領域語意的命名常數配置（如 `SPECIAL_CASE.CORE_TARGET`），將特例邏輯與一般控制流明確分離。

### 條款 C：配置映射與對照表 (Mapping Configurations)

- **禁止行為**：凡是「狀態對應樣式（Badge Class Mapping）」、「類型對應顯示文字」、「代碼對應過濾條件」等任何 Key-Value 的對照結構，嚴禁寫死在業務函數內部或元件的渲染局部範疇中。
- **標準作法**：必須全面提升至專案常數配置檔（Constants），禁止 inline 定義。

---

## 🏗️ 2. 跨專案通用開發原型 (The Architecture Prototype)

在建立任何新功能模組時，必須依據以下「資料驅動」的三步驟原型進行結構組織，並**嚴格執行強型別約束（100% 禁用 `any`）**：

### 步驟一：常數配置與型別推導原型 (`@/modules/[module_name]/lib/constants.ts`)

必須使用 `as const` 進行物件凍結，並利用 `typeof` 自動向外導出對齊的強型別，徹底消除手寫型別與重複定義的維護成本：

```typescript
// 💡 領域核心狀態配置
export const CORE_DOMAIN_STATUS = {
  NOT_STARTED: "N",
  IN_PROGRESS: "P",
  COMPLETE: "Y",
} as const;

// 💡 透過 typeof 推導出精準的字串聯集型別
export type CoreDomainStatus =
  (typeof CORE_DOMAIN_STATUS)[keyof typeof CORE_DOMAIN_STATUS];

// 💡 定義後端 API 回傳的原始基礎介面 (基於 OpenAPI 自動產生或手寫宣告防禦)
export interface BaseServerItem {
  id: number;
  code: string;
  name: string;
  status: CoreDomainStatus;
}
```

### 步驟二：展示層資料預處理原型 (Push Fors Down & Push Ifs Up)

在資料灌入組件或渲染視圖前，禁止直接傳遞複雜查詢函數或在 Template/JSX 內重複呼叫函數。必須在 JavaScript/TypeScript 範疇集中進行批次轉換（Data Transform），並**使用強型別擴充（Extends）定義前端專屬的 UI 屬性**：

```typescript
import { CORE_DOMAIN_STATUS, type BaseServerItem } from "./constants";

// 💡 定義前端展示層專用的強型別介面 (完全自解釋)
export interface ProcessedUIItem extends BaseServerItem {
  /** 狀態是否允許進行後續操作 (Up：向上推導出的布林控制流) */
  isActionable: boolean;
  /** 格式化後的顯示標籤 */
  displayLabel: string;
}

/**
 * ✅ 核心資料轉換原型：將原始 API 資料預先注入前端 UI 專屬屬性
 * 透過 Push Fors Down 進行批次處理，避免在元件視圖層內部進行迴圈計算。
 */
export function transformDomainItems(
  rawItems: BaseServerItem[],
): ProcessedUIItem[] {
  return rawItems.map(
    (item): ProcessedUIItem => ({
      ...item,
      // 將 Magic 比對與特殊分支向上推（Push Ifs Up），直接換算成純布林
      isActionable: item.status !== CORE_DOMAIN_STATUS.COMPLETE,
      displayLabel: `${item.code}-${item.name}`,
    }),
  );
}
```

### 步驟三：視圖層資料驅動原型 (`@/modules/[module_name]/components/[Component].vue`)

Template/JSX 內部必須保持高度純粹（純展示職責），禁止任何內聯（Inline）函數建立與裸字串比對，全數改由常數配置或預處理好的強型別資料驅動：

```html
<script setup lang="ts">
  import { CORE_DOMAIN_STATUS, type ProcessedUIItem } from "../lib/constants";

  // 💡 嚴格限制 Props 型別，杜絕 any 滲透
  defineProps<{
    items: ProcessedUIItem[];
  }>();

  const emit = defineEmits<{
    action: [item: ProcessedUIItem];
  }>();
</script>

<template>
  <div class="scaffold-list-wrap">
    <div v-for="item in items" :key="item.id" class="scaffold-item-row">
      <span
        v-if="item.status === CORE_DOMAIN_STATUS.IN_PROGRESS"
        class="badge-primary"
      >
        {{ item.displayLabel }}
      </span>

      <button :disabled="!item.isActionable" @click="emit('action', item)">
        Execute
      </button>
    </div>
  </div>
</template>
```

---

## 💡 3. 視覺分層編碼風格連動規範 (Coding Style Alignment)

配合全域程式碼美觀與組織分層，函數宣告必須建立清晰的視覺階層：

- **主要功能入口、業務資料轉換、核心演算法、匯出工具函數**：一律使用傳統宣告 `function name() {}`。
- **內部微操作、監聽器回調、陣列內聯方法（如 map, find, filter, some）**：一律使用箭頭函數 `() => {}`。
