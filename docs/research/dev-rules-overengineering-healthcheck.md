# Claude Code 專案規則健檢：過度設計/過度工程檢查

調查目的：對兩組 `.claude/rules/*.md`（根目錄共用規範 7 份 + `work/` 子專案規範 6 份，共 13 份）逐份健檢，
找出強制要求「用不到的抽象」「不成比例的企業級流程」「規則之間互相矛盾或重複」「寫死但專案根本沒裝的套件」
「LLM 難以穩定遵守的數字門檻」等過度設計訊號，供使用者（獨立/小團隊工程師）決定要不要精簡。這不是幫規則辯護，
是誠實列問題。

調查方式：逐字讀完 13 份規則檔 + 根目錄 `CLAUDE.md`、`work/CLAUDE.md`（確認哪些規則實際被 `@` 匯入、哪些
標「強制規則」）；用 `grep`/`find` 核對 `package.json`（root、`work/`、`mes/`）確認規則裡寫死的套件（Zod、
dayjs、date-fns、decimal.js、TanStack Query、VueUse、MSW、splitpanes）是否真的有安裝；用 `git log` 核對
專案規模（作者數、commit 數、`work/src` 檔案數）判斷「小型內部工具」的框架是否成立。每條結論附 `file:line`
或原文引用。

---

## 專案規模事實核對

- `git log --format='%an' | sort -u`：只有 2 個作者名稱（`🐧Harry`、`k`），62 次 commit——這是獨立/極小團隊
  專案，不是多團隊協作的企業產品。
- `work/src` 下 `.vue`/`.ts` 檔案共 240 個，`work/src/modules/` 底下目前只有 6 個 feature 模組
  （`selfCheck`、`core`、`working`、`shared`、`prepare`、`queryDetail`）。
- `work/package.json` 證實技術棧：Vue 3 + Vite + `@nuxt/ui`（元件庫，非 Nuxt 框架本身）、`@tanstack/vue-query`、
  `pinia`、`vee-validate`、`zod`、`dayjs`、`@vueuse/core`、`vitest` + `msw` + `@testing-library/vue`。
  `decimal.js`、`splitpanes` 在 root/`work`/`mes` 三個 `package.json` 都**查無安裝**。
- `mes/package.json` 用的是完全不同的技術棧（`bootstrap-vue-next`、`vue-multiselect`、`date-fns`），跟
  `work` 是兩個獨立前端，但兩者共用根目錄 `.claude/rules/*.md`。

---

## 結論摘要

| # | 檔案 | verdict | 一句話理由 |
|---|------|---------|-----------|
| 1 | `.claude/rules/core-coding-style.md` | over-engineered-partially（函數複雜度節） | `≤30 行／≤3 層` 是不可由 LLM 穩定驗證的裸數字門檻，容易誘發「為了行數硬拆函數」的無意義重構 |
| 2 | `.claude/rules/constants-and-magic-values.md` | **over-engineered-fully** | 明文要求「任何新功能模組」第一次出現就套三步驟完整型別/轉換層，直接違反同倉庫 `core-coding-style.md` 自己講的 AHA／Rule-of-Three |
| 3 | `.claude/rules/async-domain-rules.md` | over-engineered-partially（Result Pattern + 金額計算節） | 規則自己在同一段裡又 Result 又 throw，自相矛盾；`decimal.js` 全倉庫三個 `package.json` 都沒裝 |
| 4 | `.claude/rules/composable-design-patterns.md` | reasonable-as-is | 內容通用、克制，且每條規則都示範「先評估更輕量方案」的判斷順序，不是無條件上重機制 |
| 5 | `.claude/rules/vue-style-guide.md` | reasonable-as-is | 規則具體可執行（`v-for` 要 `key`、`reactive` 禁用有講原因），沒有強推不必要抽象 |
| 6 | `.claude/rules/vitest-testing-principle.md` | reasonable-as-is | 聚焦「測意圖不測實作」，是對抗過度設計的規則，本身不過度設計 |
| 7 | `.claude/rules/feature-slice-architecture.md` | over-engineered-partially（facade 出口 + `lib/` 決策樹步驟 1） | 6 個 feature 模組的專案被要求每個都建 facade `index.ts`、每個表單驗證都要 Zod，對 2 人團隊是不成比例的流程開銷 |
| 8 | `work/.claude/rules/frontend-dev-v2.md` | over-engineered-partially（表單與驗證節） | 任何表單一律 `Zod + VeeValidate + composables/use[Feature]Form.ts` 三件套，簡單一個輸入框也要走完整管線 |
| 9 | `work/.claude/rules/performance-and-hardware.md` | reasonable-as-is | 每條規則都掛著具體硬體/場景原因（掃描槍、工廠手套），不是空泛最佳實踐 |
| 10 | `work/.claude/rules/design-system-colors.md` | reasonable-as-is | 誠實記載歷史包袱（`.cn-card-root` 的 `!important` 補丁不確定是否生效），沒有硬包裝 |
| 11 | `work/.claude/rules/nuxt-ui.md` | reasonable-as-is | 全是第三方套件（Reka UI/floating-ui）的真實技術限制，不是自造規範 |
| 12 | `work/.claude/rules/architecture.md` | over-engineered-partially（與根目錄 `feature-slice-architecture.md` 近乎逐字重複） | 「facade 出口」「`lib/` 決策樹」兩段程式碼範例與根目錄檔案逐字相同，維護兩份等於維護一份風險兩倍 |
| 13 | `work/.claude/rules/i18n.md` | reasonable-as-is | 5 語系是真實產品需求，CSS 折行防線是已驗證過的既有修補，非預先設計 |

---

## 逐檔細節

### 1. `core-coding-style.md`

`## 函數複雜度` 一節：

> 單函數 ≤30 行，巢狀 ≤3 層。業務閾值一律具名常數，禁魔術數字

這條本身沒錯，但它是唯二用**裸數字**當強制門檻的規則（另一個是 `constants-and-magic-values.md` 的
`0,1,2` 舉例，那個是反例不是規則本身）。LLM agent 讀到這條，遇到一個 32 行但邏輯清楚、拆開反而破壞可讀性的
函數時，容易機械式硬拆，這正是本檔案自己在同一份文件開頭反對的「過早抽象」。其餘章節（AHA、Push Ifs Up、
Object Map、Push Fors Down）都合理、克制，是這 13 份裡寫得最好的之一。

### 2. `constants-and-magic-values.md` —— 最嚴重的自相矛盾

本檔案是所有規則裡對「新增任何功能」要求最重的一份，而且直接跟同倉庫另一份規則矛盾：

`core-coding-style.md` 開頭：

> ## AHA 原則
> 不要過早抽象。相同邏輯出現第三次、用例已穩定，才建立抽象；接受必要的重複優於錯誤的抽象。

`constants-and-magic-values.md` 卻寫：

> 在建立任何新功能模組時，必須依據以下「資料驅動」的三步驟原型進行結構組織，並**嚴格執行強型別約束
> （100% 禁用 `any`）**

也就是說，同一個倉庫的兩份被 `CLAUDE.md` 同時 `@` 匯入、且被標為「強制規則沒有例外」的文件，一份說「用例
穩定、出現第三次才抽象」，另一份說「任何新功能模組第一次出現就要建完整常數層 + 型別推導 + 展示層轉換函數 +
純視圖元件三層原型」。對一個 2 人團隊、6 個 feature 模組的專案，這代表每加一個只有兩三個狀態值、只會用一次
的小功能（例如一個內部維護頁的簡單 enum），也被要求先寫 `as const` map、`typeof` 型別推導、
`transformDomainItems` 批次轉換函數、`ProcessedUIItem extends BaseServerItem` 擴充介面——这套「步驟一到
步驟三」的範例本身寫得很完整，但完整到已經是給教學文件用的示範規模，而非給日常小改動的最小規範。

`## 🏗️ 2. 跨專案通用開發原型` 整節（步驟一、二、三）建議整節砍掉具體範例，只留條款 A/B/C 的原則性禁止
（不裸露魔術字串、不裸露特例代號、不 inline mapping），把「要不要建三層轉換管線」交還給 AHA 原則判斷，
不要用範例把它變相變成強制模板。

### 3. `async-domain-rules.md`

`## Result Pattern` 一節先立規矩：

> 禁止在同一專案混用 `throw` / 回傳 `null` / 回傳 `{ error }` 三種錯誤處理風格。統一用 `Result<T, E>` + `AppError` discriminated union

緊接著下一句：

> queryFn 內用 Result 接收，驗證失敗才轉 throw 交給 TanStack Query 處理快取與重試。

這句本身就在同一個資料流裡「用 Result，然後轉 throw」——跟前一句「禁止混用」在字面上互相打架（雖然可以
辯稱這是刻意的邊界轉換，但規則文字沒有講清楚「queryFn 邊界是唯一允許 throw 的例外」，容易讓 agent 誤解為
規則本身自相矛盾，各憑理解各寫一套）。

`## 金額／公式計算` 一節：

> 避免 `+`/`*` 直接處理浮點數，改整數分位運算或 `decimal.js`

`decimal.js` 在 `root`、`work/package.json`、`mes/package.json` 都**沒有安裝**（`grep -rn "decimal.js"
*/package.json` 無結果）。規則寫成「或」給了整數分位運算的替代方案，還不算強制寫死沒裝的套件，但如果真的有
金額計算場景，agent 大機率會直接 `npm install decimal.js` 而不會先問——這是規則該加一句「先確認是否已安裝，
未安裝優先用整數分位運算」來避免的隱性風險，不是致命問題但值得注意。

### 4. `composable-design-patterns.md` — reasonable

每個小節都先給「不要做」的反例、再給「這樣做」的正例，而且反例往往就是「更重的方案」（全域 store、暴露
setter、手動 `ref`+`watch` 同步），正例反而是更輕量的做法（slot、`computed`、options 函數）。`VueUse
優先原則` 一節是這份文件裡最實用的一條，直接省掉大量自造 composable 的工程量。沒有發現需要精簡的地方。

### 5. `vue-style-guide.md` — reasonable

`## 狀態宣告：只用 ref` 禁用 `reactive` 有給明確理由（「整包重新賦值會靜默斷開響應鏈」），是可驗證、
有真實踩坑背景的規則，不是教條式禁止。其餘條款（`v-for` 要 `key`、`Template` 表達式複雜度門檻）都可具體
執行，沒有發現自我矛盾或不成比例之處。

### 6. `vitest-testing-principle.md` — reasonable

整份文件的核心訴求（「測意圖不測實作」「禁止斷言內部狀態/私有方法呼叫」）正是對抗過度設計/過度耦合測試的
規則本身，跟本次健檢的精神一致，沒有發現需要精簡之處。

### 7. `feature-slice-architecture.md`

`## 邊界規則` 的「模組對外出口（facade）」與 `## lib/ 型別來源決策樹` 步驟 1：

> 需要 runtime 驗證？（表單、使用者輸入）
> - YES → 寫 Zod（或等效 schema 工具）schema 放 `lib/schemas.ts`，型別用 `z.infer<>` 推斷

對只有 6 個 feature 模組、2 人維護的專案，「每個模組必須有 `index.ts` facade，只能 export 明確設計為跨
模組用的型別」＋「任何表單一律 Zod schema」疊加起來，等於每加一個功能都要多寫一層 facade 檔案 + 一層
schema 檔案，即使這個模組目前只有一個呼叫方、這個表單只有一個必填欄位。這條規則本身寫的「AHA 原則、3+
處重複才抽出」在 `composable-design-patterns.md`／`core-coding-style.md` 有出現，但 `feature-slice-
architecture.md` 自己對 facade／Zod 這兩件事沒有比照套用「先看用例是否穩定」的但書，是規則之間標準不一致
的地方。

### 8. `work/frontend-dev-v2.md`

`### 表單與驗證` 一節：

> **表單標準資料流：**
> 1. `lib/schemas.ts` — 定義 Zod schema
> 2. `composables/use[Feature]Form.ts` — `useForm({ validationSchema: toTypedSchema(schema) })`，串接 TanStack Mutation
> 3. `views/` 或 `components/` — 解構 `defineField` / `errors`，綁定至 `BaseInput` 或 `BFormInput`

沒有區分「這是給複雜多欄位表單用的標準流程」還是「所有表單，包括只有一個欄位的搜尋框，都要走這三步」。
字面上是後者（「表單標準資料流」沒有加但書）。工廠內部工具常見的簡單表單（例如單一備註輸入框、單一下拉
篩選）被迫繞三層檔案，這跟 `nuxt-ui.md`／`architecture.md` 裡反覆強調的「AHA 原則、不強制先包一層」精神
矛盾——同一個 `work/.claude/rules/` 資料夾內部就有規則互相打架（`nuxt-ui.md` 說「不強制先包一層才能用」，
`frontend-dev-v2.md` 卻對表單無條件要求三層管線）。

### 9–11. `performance-and-hardware.md` / `design-system-colors.md` / `nuxt-ui.md` — reasonable

三份都是「先講 WHY（真實踩過的坑或硬體限制）才給規則」的寫法，符合 `core-coding-style.md` 自己對註解的
要求（「只在 WHY 不明顯時寫」）。特別是 `design-system-colors.md` 裡這句誠實揭露不確定性的敘述：

> `.cn-card-root` 這條用 `!important` 蓋過 `BaseCard.vue` 自己的 `:deep()` 樣式，是刻意的……`BaseCard.vue`
> 裡的 `:deep(.cn-card-root)` 數值目前並未真正生效，改動前務必先確認畫面實際顯示是否改變，不要只憑程式碼
> 推論兩者衝突就刪除。

這種「講清楚哪裡是技術債、哪裡不要亂動」的寫法，是這 13 份文件裡最不像「過度設計」、最像「真實維運筆記」
的段落，值得當其他規則檔的寫法範本。

### 12. `work/architecture.md` — 與根目錄 `feature-slice-architecture.md` 逐字重複

`work/CLAUDE.md` 的 `@` 匯入清單只有：

```
@.claude/rules/core-coding-style.md
@.claude/rules/constants-and-magic-values.md
@.claude/rules/async-domain-rules.md
@.claude/rules/composable-design-patterns.md
@.claude/rules/vue-style-guide.md
@.claude/rules/vitest-testing-principle.md
```

**沒有**匯入根目錄的 `feature-slice-architecture.md`——但 `work/.claude/rules/architecture.md` 幾乎是把
`feature-slice-architecture.md` 整份重寫了一遍，兩份文件裡以下兩段程式碼範例逐字相同：

- `lib/` 型別來源決策樹的 `CreateOrderSchema`/`CreateOrderForm` 範例（`feature-slice-architecture.md`
  對照 `work/architecture.md:84-97`，兩邊變數名、註解、程式碼完全一致）
- 「模組對外出口（facade）」的 `modules/feature-order/index.ts` 範例（`OrderList`、`OrderSummary`、
  `useOrderQuery`、`useOrderStore`、`CreateOrderSchema`、`formatOrderDate` 這幾個具體識別字兩邊一字不差，
  `work/architecture.md:101-113`）

這代表：要嘛 `work` 其實應該直接 `@` 匯入根目錄的 `feature-slice-architecture.md`（像它匯入其他 6 份
共用規範一樣），要嘛這份根目錄檔案對 `work` 根本不適用該刪掉匯入清單外的暗示。現狀是「同一套架構規則被
複製貼上到兩個檔案，各自維護」——已經出現局部漂移的證據：`work/architecture.md` 多了「`core/composables/`
只放 VueUse 沒有覆蓋的通用能力」這句根目錄版本沒有的補充，而 `frontend-dev-v2.md` 又用另一種措辭
（`修改既有舊檔案開發新功能（用 Facade 包舊元件）` vs `architecture.md` 的 `不修改舊有 stores/、
components/、views/既有檔案（除非專門重構）`）重複講同一條「別碰舊檔案」的規定第三次。三份文件
（根目錄 `feature-slice-architecture.md`、`work/frontend-dev-v2.md`、`work/architecture.md`）疊在一起，
對同一件事（模組邊界、facade、型別決策樹）給出三個版本，這正是這套規則體系自己在
`constants-and-magic-values.md` 條款 C 裡反對的「對照表散落各處，沒有單一事實來源」——只是這次違規的是
規則檔案本身，不是業務程式碼。

### 13. `work/i18n.md` — reasonable

5 個真實語系、CSV 匯出/匯入流程、`:lang(th)` 折行防線都對應到具體已存在的檔案與已驗證過的視覺問題（見
`design-system-colors.md` 對 `_component-patches.scss` 的說明相互印證），不是預先設計的假想需求。

---

## 總結

**最嚴重的問題不是任何單一規則寫得誇張，而是規則體系內部不一致**：`core-coding-style.md` 開宗明義講 AHA
（用例穩定第三次才抽象），但 `constants-and-magic-values.md`、`feature-slice-architecture.md` 的 facade/
Zod 要求、`work/frontend-dev-v2.md` 的表單三層管線，全部要求「第一次出現就上完整架構」，三份規則各自都在
違反根目錄第一份規則講的原則，而且沒有一份規則自己承認這個矛盾或給出「什麼情況可以先不做」的但書。對一個
2 人團隊、13 個 feature 模組（`work` 6 個 + 其他 repo）的專案，這套疊加起來的強制流程（Result Pattern +
三層非同步分工 + Zod 表單管線 + facade-only export + 三步驟常數原型）明顯是照抄大型團隊的治理模式，套用在
不需要這種治理成本的規模上。

**最差的三份**：

1. `constants-and-magic-values.md`——`## 🏗️ 2.` 整節的三步驟範例是本次健檢裡唯一夠得上
   over-engineered-fully 的檔案，且是跟同倉庫其他規則矛盾最直接的一份。
2. `work/architecture.md` 與根目錄 `feature-slice-architecture.md`——內容逐字重複，維護成本雙倍，且已經
   開始局部漂移（各自多了對方沒有的句子），未來只會越改越不同步。
3. `work/frontend-dev-v2.md` 的表單三層管線——沒有依表單複雜度分級，簡單表單也被強制走完整 Zod+VeeValidate
   +composable 流程。

**root vs work 是否衝突**：不是直接互斥的衝突，而是「同一件事講三遍、各講各的版本」——`work/CLAUDE.md`
沒有匯入根目錄 `feature-slice-architecture.md`，但 `work/architecture.md` 幾乎是它的複製品，多出的內容
又被 `work/frontend-dev-v2.md` 再講一次。三份疊起來對「模組怎麼切」這件事的權威來源是模糊的。

### 建議動作（照優先順序）

1. **刪 `constants-and-magic-values.md` 的 `## 🏗️ 2.` 整節範例程式碼**（步驟一/二/三），只留條款 A/B/C
   的原則文字；把「要不要建三層轉換管線」交還 AHA 判斷，不要用範例把它變成事實上的強制模板。
2. **合併 `work/architecture.md` 跟根目錄 `feature-slice-architecture.md`**：要嘛讓 `work/CLAUDE.md`
   直接 `@` 匯入根目錄那份（像它匯入其他 6 份規範一樣），`work/architecture.md` 只留 Nuxt UI／`work`
   專屬差異（globs、`design-system/` 路徑細節）；要嘛反過來，把根目錄那份標成「`work` 以外適用」，
   避免兩份文件各自維護同一段 facade/Zod 範例程式碼。
3. **`work/frontend-dev-v2.md` 的表單三層管線加一句但書**：例如「單欄位、無需 runtime 驗證的簡單表單
   可以只用 `ref` + 原生驗證，不必走 Zod+VeeValidate 三層」，呼應同資料夾 `nuxt-ui.md` 已經寫的 AHA 精神。
4. **`core-coding-style.md` 的 `≤30 行／≤3 層` 改成「原則上」而非硬門檻**，或加一句「邏輯單一、拆分只會
   降低可讀性時不必強拆」，避免 agent 為了數字機械式重構。
5. **`async-domain-rules.md` 的 Result Pattern 段落補一句**，明講「queryFn 邊界是唯一允許把 Result 轉
   throw 的例外」，消除跟「禁止混用」那句的字面矛盾；`decimal.js` 那句加註「先確認專案是否已安裝，
   未安裝優先用整數分位運算」，避免因為規則字面授權而多裝一個沒人在用的套件。
