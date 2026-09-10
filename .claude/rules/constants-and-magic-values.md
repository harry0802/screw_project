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

上述三條款只在邏輯或用法已穩定、非一次性時才需要落成獨立配置檔（AHA 原則，見 `core-coding-style.md`）；常數與型別優先用 `as const` + `typeof` 推導，不手寫重複型別。

---

## 💡 2. 視覺分層編碼風格連動規範 (Coding Style Alignment)

配合全域程式碼美觀與組織分層，函數宣告必須建立清晰的視覺階層：

- **主要功能入口、業務資料轉換、核心演算法、匯出工具函數**：一律使用傳統宣告 `function name() {}`。
- **內部微操作、監聽器回調、陣列內聯方法（如 map, find, filter, some）**：一律使用箭頭函數 `() => {}`。
