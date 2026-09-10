# 廠區排班表電子化系統——實作方式研究文件

## 文件目的與範圍

本文件是**研究文件**，不涉及任何程式碼變更，也不修改 PRD 本身（`docs/PRD_廠區排班表電子化系統_整合版 (2).md`，v1.11，已定案）。目的是針對 PRD 已定案架構下、還沒展開細節的三個技術決策點，列出候選實作方案、優缺點、代價，並附上調查依據，供使用者決策參考。

三個問題各自獨立，範圍已由使用者明確限定：

1. **機台範圍維護機制**——工程師維護的結構化機台分組（比照 `work/` 專案 `AREA_OVERRIDES` 手法），但要留一條「未來換成生管在後台 UI 編輯、存 DB」的遷移路徑。**不是** PRD 4.1 節生管填的 `zones.machine_range_text` 自由文字欄位本身（那個維持不變）。
2. **「排班 vs 實際產出」對照分析的資料設計**——只列架構層級的候選方案與代價，不寫 SQL／演算法細節，且要點出與問題一的關聯。
3. **`mes`（Plain JS + Bootstrap Vue Next）下排班表單的動態選項與手刻欄位**——只研究「選項內容動態抓 API」的既有慣例，欄位結構／版面本身三課各自手刻，不做 schema-driven form renderer。

## 決策紀錄（使用者已拍板）

| 問題                     | 選定方案                                                                                     | 狀態                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 一：機台範圍維護機制     | **方案 A**（介面 `MachineZoneResolver` + config-backed 實作 + `AppServiceProvider` binding） | ✅ 已決定，實作時程未定                                                                |
| 二：排班 vs 實際產出對照 | ~~架構 2~~ → **架構 1**（即時 Parse，Lazy / On-demand Parsing）                              | ✅ 已改定，**本期仍不實作**——PRD 8.3 節的 8 張表不變，屬於未來需要時才動工的既定路線圖 |
| 三：`mes` 表單 view 組織 | **方案 A**（三個獨立 view + router children）                                                | ✅ 已決定                                                                              |

**問題二決策異動說明**：原研究建議架構 2（寫入時展開存 JSON），因為效能較好、且貼近 PRD 現有的快照哲學；但使用者評估「系統剛上線、資料量只有幾百筆」的 MVP 階段，改採**架構 1（即時 Parse）**，理由是：

- 架構 2 會產生「`machine_range_snapshot`（文字）」與「展開後機台清單（JSON）」兩份互相依賴的資料，寫入當下若展開邏輯有 bug、或未來任何補丁流程只改了其中一份，兩者會**悄悄漂移不一致**，且不易察覺（沒有 single source of truth 可以互相校驗）。
- 架構 1 永遠從 `machine_range_snapshot` 這一份原始文字即時展開，沒有第二份資料要保持同步，資料不一致的 bug 面完全不存在；代價（重複 parse 的效能成本）在「幾百筆」的資料量級下可忽略不計。
- 這是「先求正確、資料量小時不必預先為效能付複雜度成本」的 MVP 判斷，等資料量真的大到 parse 效能變成問題時，再考慮升級到架構 2（屆時可以用問題一的結構化 resolver 降低展開邏輯本身的風險，見下方「與問題一的關聯」）。

以下內文保留原始研究時的候選比較與「僅供參考、非定案」措辭，供回顧選擇理由用；實際決策以上表為準。

---

## 問題一：機台範圍維護機制的漸進式架構

### 背景與既有參考

`work/src/modules/shared/services/machineApi.ts`（已讀取全文，L1-107）目前的做法：

- L12-54：`AREA_OVERRIDES: Record<string, string>`，機台代碼（`BF01`/`A01`...）→ 分區標籤（`A01_BF-1`/`A01_A-1`...）的純物件常數，寫死在 `.ts` 檔案裡。
- L9 註解明白寫著「單一事實來源」，改動只能靠工程師改 code + PR + deploy。
- L56-58：`MachineSchema` 用 zod `.transform()`，在解析 API 回應時即時套用 override，是「執行期查表」而非「build time 常數替換」，因此理論上底層儲存换掉（例如換成從某處 fetch 回來的 Map）並不需要動呼叫端邏輯，只需要動 `AREA_OVERRIDES` 這個值的取得方式。
- 這是 `work/`（TS 專案）的範例，`laravel/` 後端要做的是**同樣精神、不同語言**的版本：機台代碼 → Zone 的結構化查表能力，現階段一樣用「工程師維護、寫在 code 裡」的方式，但要為未來「生管自己編輯存 DB」留遷移路徑。

### 研究一：業界／官方的「code 設定 → 可替換 DB 儲存」漸進式架構

**查證對象：`spatie/laravel-settings`**（使用者指定要查證的套件）

已查證（非憑印象）：

- GitHub repo `spatie/laravel-settings`（<https://github.com/spatie/laravel-settings>）與其 `config/settings.php`（<https://github.com/spatie/laravel-settings/blob/main/config/settings.php>，已直接讀取內容）：
  - 核心抽象是 `SettingsRepository` 介面，任何儲存後端都必須實作它（`getPropertiesInGroup()`／`createProperty()`／`updatePropertiesPayload()` 等方法）。
  - 套件內建兩種現成 repository：`DatabaseSettingsRepository`（資料表）與 `RedisSettingsRepository`（Redis），透過 `config/settings.php` 的 `repositories` 陣列設定各自的連線／資料表／prefix。
  - `default_repository` 設定值決定「沒有指定 repository 時」的預設後端（預設 `'database'`）；每個 Settings 類別也可以用 static method `repository()` 覆寫指定要用哪個 repository。
  - 文件明確說明「可以自己寫 custom repository」，只要實作 `SettingsRepository` 介面並在 `config/settings.php` 註冊即可被套件使用，官方原文（經查證）強調 constructor 會收到 `$config` 陣列，也能額外注入其他依賴。

**查證結論**：`spatie/laravel-settings` 本身**沒有內建「陣列/env repository」**（它內建的兩種是 DB 與 Redis，不是「code 常數」），但它驗證的是更重要的一件事——**Repository Pattern + Interface 抽象 + config 指定實作類別**，是 Laravel 生態系官方／知名套件公認可行的「儲存後端可替換」標準做法：呼叫端永遠對介面寫程式，換儲存後端只是換一個綁定，不改呼叫端邏輯。這正是題目要的「先 code、後 DB、可無痛切換」精神的成熟先例，只是要自己補一個「PHP config 陣列」的 repository 實作（套件沒有現成的，但介面設計本身就允許你加）。

（Sources: [spatie/laravel-settings](https://github.com/spatie/laravel-settings), [config/settings.php](https://github.com/spatie/laravel-settings/blob/main/config/settings.php)）

**Repository Pattern / Strategy Pattern 的一般作法**：這其實就是經典 GoF Strategy Pattern 在「設定資料來源」情境的應用——定義一個 contract（interface），現階段的實作類別讀 PHP config 陣列，未來的實作類別改讀 Eloquent/DB；呼叫端只依賴 contract，透過 Laravel 的 Service Container（`bind()`／`singleton()`）決定當下要注入哪個實作。這不需要额外套件，是 Laravel 框架本身（`AppServiceProvider::register()`）就原生支援的能力。

### 研究二：這個專案的既有分層慣例

已讀取 `laravel/app` 目錄結構與 `laravel/composer.json`：

- `app/` 底下只有 `Console`、`Http`（僅 `Controllers`）、`Models`（只有一個 `User.php`）、`OpenApi`、`Providers`（`AppServiceProvider.php` 是空殼，`register()`/`boot()` 都是空的）。
- **這個專案目前完全沒有 Service 層或 Repository 層的既有慣例**——所有業務邏輯（含查詢、驗證、計算）都直接寫在 `app/Http/Controllers/Api/**` 底下的 Controller 裡（例如 `Work/StationDailyReportController.php`、`Work/ReworkController.php` 直接用 query builder 操作 `works.machine`），沒有 Eloquent Model（除了 `User`），沒有 interface binding 的先例。
- `composer.json` 的 `autoload.psr-4` 只註冊了 `App\` → `app/`，沒有額外命名空間，所以新增 `app/Services/`、`app/Repositories/`、`app/Contracts/` 之類的資料夾完全合法、不需要改 `composer.json`（PSR-4 會自動涵蓋子目錄），但**這是新引入的分層慣例，不是延續既有慣例**——這點在下面方案比較時要明確告知使用者，不能假裝這是「順著既有架構走」。
- 沒有既有 `config/*.php` 存放這類業務常數對照表的範例（`config/` 目錄只有框架與套件的設定檔），所以「PHP config 陣列」方案在這個專案裡也是新模式，但完全符合 Laravel 框架本身 `config()` helper 的標準用法，不算奇怪。

### 候選方案

**方案 A：`app/Contracts/MachineZoneResolver.php` 介面 + `app/Services/ConfigMachineZoneResolver.php`（讀 `config/machine_zones.php`）+ `AppServiceProvider` 綁定**

- 介面示意（只列 contract 形狀，非最終程式碼）：`resolveZone(string $machineCode): ?string`、`machinesInZone(string $zoneCode): array`。
- 現階段實作讀一個新建的 `config/machine_zones.php`（PHP 陣列，仿 `AREA_OVERRIDES` 精神），改動走 PR + `config:cache` 清快取 + deploy。
- 優點：
  - 呼叫端（Controller／未來的 Service）只依賴介面，未來加一個 `DatabaseMachineZoneResolver implements MachineZoneResolver` 並在 `AppServiceProvider` 把 binding 換掉，呼叫端**一行都不用改**。
  - PHP config 陣列有 OpCache/`config:cache` 加持，效能是所有方案裡最好的，且完全不需要資料庫遷移。
  - 直接對應 `work/` 專案 `AREA_OVERRIDES` 的精神，團隊已有心智模型，學習成本低。
- 缺點：
  - 這個專案目前沒有 Contracts/Services 分層慣例（已查證），是本次新引入的架構決策，需要使用者認可要不要開這個先例。
  - 介面設計得夠不夠用（要不要支援「一個機台屬於多個 Zone 的歷史版本」之類）得先想清楚，介面一旦被多處呼叫端依賴，之後改介面簽章的成本比改實作類別高。
- 切換到 DB 驅動的改動範圍：新增一個實作類別 + migration/seeder 把現有 config 陣列的資料灌進資料表 + 改一行 `AppServiceProvider` binding + 刪除舊 config 檔（可選，也可以保留做 fallback/seed 用）。**呼叫端程式碼零改動**，這是此方案最大的價值。

**方案 B：不做介面抽象，直接把資料放在 `config/machine_zones.php`，呼叫端直接呼叫 `config('machine_zones.overrides')`**

- 優點：最簡單，符合 AHA 原則精神（現階段只有一種實作，先不要為了「假設中的未來」預先抽象），改動量最小，任何人都看得懂。
- 缺點：
  - 未來真要換成 DB 驅動時，**所有呼叫 `config('machine_zones...')` 的地方都要逐一改成呼叫 DB 查詢**，改動範圍與呼叫點數量成正比，不是「換一個 binding」就能解決。
  - 如果排班系統上線後這個查詢邏輯被多處呼叫（Zone 管理頁、排班表單、未來問題二的機台展開邏輯都可能要用到），到時候要重構的檔案數可能不少，且容易漏改。
- 切換到 DB 驅動的改動範圍：**與呼叫點數量成正比**，是所有方案裡最大的，且重構期間新舊呼叫端可能並存造成資料不一致風險。

**方案 C：仿 `spatie/laravel-settings` 的完整 Repository 抽象（自訂 `MachineZoneRepository` 介面 + `config/machine_zones.php` 的 `repositories` 陣列比照 spatie 套件配置格式，支援多組 repository 並存與 per-class override）**

- 優點：架構彈性最大，未來要同時支援「大部分 Zone 用 code 設定、少數已遷移的 Zone 用 DB」這種漸進式混合遷移（而不是整批一次切換）也能處理。
- 缺點：
  - 對這個功能的實際規模（機台分組，資料量小、變動不頻繁）是明顯過度工程——PRD 本身在多處強調「不建 XXX，避免過度設計」（如 4.7 節 Quick Picks、8.3 節 `schedule_audit_logs`）的精神，這裡若照搬 spatie 套件等級的複雜度會與 PRD 既有的克制精神矛盾。
  - 團隊需要額外學習/維護這層抽象，而目前專案（已查證）連最基礎的 Service 層都還沒有，一步到位蓋這麼重的架構風險偏高。
- 切換到 DB 驅動的改動範圍：理論上最小（連 binding 都不用整批換，可以逐 Zone 遷移），但建置初期的複雜度投資最高。

### 建議（僅供參考，非定案）

建議採**方案 A**：一個小介面 + 現階段 config-backed 實作 + `AppServiceProvider` binding。理由：

- 比方案 B 多付出的成本很低（一個 interface 檔案 + 一次 binding），但換來「未來切 DB 時呼叫端零改動」的實質保障，使用者已明確說「評估以後可能會想切換」，值得現在就把這個保險買起來。
- 比方案 C 保守很多，符合這個專案目前的實際架構成熟度（尚無 Service 層先例）與 PRD 一貫的「不過度設計」原則，等真正需要多 repository 並存的彈性時再升級也不遲（YAGNI）。
- 需要使用者決定的是：要不要接受在這個目前只有 Controller 層的專案裡，為這個功能新開 `Contracts/`／`Services/` 目錄——這算是一個小範圍的架構先例，未來其他功能會不會援引這個先例，是使用者的架構治理決定，不是本文件能替使用者拍板的。

---

## 問題二：「排班 vs 實際產出」對照分析的資料設計候選架構

### 背景

PRD 第7節（L192）與 8.3 節（L124, L273-275）已明確：本期**不做**這個對照分析，`daily_schedules` 只存快照（`zone_snapshot`／`machine_range_snapshot`／`machine_count_snapshot`，文字形式如 `"C01~C13, C18~C22"`），`WORKS.MACHINE` 是純字串欄位、用 query builder `->where('works.machine', $machine)` 查詢（已於 `laravel/app/Http/Controllers/Api/Work/StationDailyReportController.php` L88, L90 等處確認多處這種寫法，無 Eloquent Model）。這裡只研究：**未來要做這個分析時，資料設計上有哪幾條路**。

### 候選架構

**架構 1：查詢當下即時展開範圍文字比對（Lazy / On-demand Parsing）**

- 做法：分析報表執行當下，讀 `daily_schedules.machine_range_snapshot`（如 `"C01~C13, C18~C22"`），即時 parse 成機台代碼清單，再拿這份清單去 `WHERE works.machine IN (...)` 查對照。
- 代價／風險：
  - 每次查詢都要重新 parse 文字範圍字串，範圍字串是人工填寫的自由文字（PRD 4.1 節：後台人工維護），格式一致性沒有保證（可能有全形字元、多餘空白、範圍符號不一致等），parse 失敗或漏判的風險完全由分析當下承擔，出錯不易察覺（沒有事先驗證的機會）。
  - 效能隨資料量/查詢頻率累積：報表若做成常駐儀表板、高頻重複查詢，等於每次都在重算同一份不變的展開結果。
  - 優點：完全不需要改動現有 8 張表結構或新增欄位，最小侵入性，符合 PRD「本期不建對應欄位或邏輯」的立場，真的要做時才動手，避免預先為「可能用不到」的功能設計付出成本。

**架構 2：寫入時就順便存一份展開後的機台代碼清單（Eager Expansion at Write Time）**

- 做法：`daily_schedules` 新增一個欄位（例如存 JSON 陣列），寫入排班紀錄當下，同時把 `machine_range_snapshot` 展開成實際機台代碼清單存起來，之後查詢對照分析時直接讀這個結構化清單，不用再 parse 文字。
- 代價／風險：
  - 需要修改既有 `daily_schedules` schema（新增欄位），即使欄位可為 nullable 不影響既有功能，也是本期「已定案 8 張表」之外的變動，需要重新走一次架構決策/migration。
  - 展開邏輯（文字範圍 → 機台代碼清單）本身的正確性，仍然依賴「範圍文字寫得夠規則」這個前提，跟架構1面臨一樣的資料品質風險，只是把這個風險提前到寫入當下承擔（好處是可以在寫入當下就驗證/回饋給使用者，比查詢當下才發現要好）。
  - 優點：分析查詢效能最好（不用重複 parse），且「當時展開的機台清單」本身也是一份忠實的歷史快照（機台重組後不受影響），跟 PRD 8.3 節「版本正確性靠交易表快照，不靠另建版本控制表」的既有精神一致——如果真的要做這個分析，這個方向最貼近 PRD 現有的快照設計哲學。

**架構 3：完全不處理，留給人工用 Excel/報表工具做過渡方案（Manual Reconciliation）**

- 做法：不在系統內建任何對照邏輯，需要分析時，生管手動匯出 `daily_schedules` 與 `WORKS` 的資料（或直接兩邊各自匯出 Excel），人工核對機台範圍與產出。
- 代價／風險：
  - 每次分析都要人工重工，無法自動化、無法排程跑報表，長期人力成本最高。
  - 但完全零開發成本，且不綁定任何未來可能要改的資料結構決策——如果這個分析需求最終沒有變成常態性需求（PRD 本身也只說「未來可能想做」，不是確定需求），這是投資風險最低的選擇。
  - 符合 PRD 反覆強調的「不是本期要做的功能，先不建...避免過度設計」的一貫立場，是三個候選裡與 PRD 現有措辞最一致的一個。

### 與問題一的關聯（重要）

這兩個問題不是獨立的。**問題一如果最終真的做出「結構化機台分組」（方案 A 或 C，其中有一個可查詢的 `resolveZone()`/`machinesInZone()` 介面），會直接影響問題二架構 1 與架構 2 的可行性與風險等級**：

- 目前 PRD 定案的機台範圍儲存方式是**純自由文字**（`zones.machine_range_text`、`daily_schedules.machine_range_snapshot`），不管問題二選哪個架構，「把範圍文字展開成機台代碼清單」這一步，本質上都是在對一段沒有 schema 保證的人工輸入字串做 parse，可靠度上限被文字輸入品質卡死。
- 如果問題一做出結構化機台分組能力（不管是方案 A 的 config-backed resolver 或方案 C 的 DB-backed repository），這個「展開」動作就有機會**從「臨時寫一個 parser 去猜文字裡的範圍語法」，升級為「呼叫既有、已經被驗證過的 `machinesInZone()` 介面」**——因為機台分組本身變成一個有明確 contract 保證輸出格式的服務，不再是每次分析都要重新面對「C01~C13, C18~C22」這種格式的自由文字解析風險。
- 具體來說：
  - 若問題一停在「純自由文字」現況不變 → 問題二無論選架構 1 或 2，「文字 parse」這一步都是全新開發、且承擔前述資料品質風險，跟問題一完全無關、各自為政。
  - 若問題一做出方案 A/C 的結構化 resolver → 問題二的「展開」邏輯可以直接複用該 resolver 的輸出（不用重新發明一套 parse 規則），可靠度顯著提升，而且如果 resolver 未來換成 DB 驅動、資料本身有後台編輯與驗證，展開結果的正確性又會再提升一層。
- 換句話說，問題一的技術決策**是問題二的地基**：問題一投資得越紮實（結構化程度越高），問題二將來真的要做時，開發成本與資料品質風險都越低；但如果問題一停留在最小可行的方案（甚至維持現況純文字不做任何抽象），問題二未來要做時，兩者的技術債會疊加在一起同時清償。這是使用者評估「問題一要投資多少」時，值得一併考慮的下游效益，不是短期就能看到的。

---

## 問題三：`mes`（Plain JS + Bootstrap Vue Next）下排班表單的既有慣例與候選方案

### 研究一：動態選項的既有慣例（已讀取具體檔案佐證）

已讀取 `mes/src/views/maintain/DefectItem.vue`（全文 252 行）、`mes/src/views/Schedule.vue`（全文 892 行）、`mes/src/views/qa/NonconformityForm.vue`（節錄關鍵段落）、`mes/src/views/qa/SelfCheck.vue`／`OptSelfCheck.vue`（節錄開頭與 import），確認這個既有慣例：

1. **資料容器統一叫 `resources`**：`ref({ items: [] })`（`DefectItem.vue` L112-114）、`ref({ operations: [], schedules: [] })`（`Schedule.vue` L431-434）——所有從 API 拿回來、要餵給下拉選單/表格的資料，一律放在一個叫 `resources` 的 `ref` 物件裡，命名成 `resources.xxx`，不是零散各自命名的 `ref`。
2. **`onMounted` 直接打 `axios.get`，`.then()` 內把 response 塞進 `resources.xxx`**：
   - `DefectItem.vue` L241-251：`onMounted(() => { axios.get("/mes/defect-item", {...}).then((response) => { resources.value.items = response.data.data }) })`。
   - `Schedule.vue` L851-861：`onMounted` 內對 `/tiptop/ecb-file` 發請求，把結果塞進 `resources.value.operations`，供上方 `multiselect` 的 `:options="resources.operations"`（L52）直接綁定。
   - `NonconformityForm.vue` L4223-4225：`axios.get("/mes/defect-item", { params: { sort: "defect_items.code" } })`，異步組合進表單選項（`Promise.all` 搭配另一個 conmas 查詢，用 `requestId` 標記過期請求避免競態——這點跟本專案 `composable-design-patterns.md` 的 async 競態處理原則一致，是個可以直接抄的良好範例）。
   - 沒有用 TanStack Query 或任何查詢層封裝，是直接在 view 的 `<script setup>` 裡打 API，符合 `mes/CLAUDE.md` 明講的「Import Axios directly in each view — no service layer abstraction」。
3. **元件 `:options` 綁定慣例**：
   - `BFormSelect`／`BFormSelectOption`：`NonconformityForm.vue` L1121-1129，`:options="occurrenceStationOptions"`，並用 `<template #first>` 加一個 `-- 請選擇 --` 的空值選項。
   - 第三方 `Multiselect`（`vue-multiselect`）：`Schedule.vue` L47-63，`:options="resources.operations"` + `track-by`/`label` 指定顯示欄位，這是「需要可搜尋的大清單」時的既有選擇（該專案已安裝 `vue-multiselect`，不是本次要新引入的套件）。
   - `BFormCheckboxGroup`：`Schedule.vue` L82-88，`:options="statusOptions"` 綁定 checkbox 群組，`statusOptions` 是一個 `{text, value}` 陣列（可以是靜態或動態）。
4. **靜態 vs 動態選項並存是既有慣例**，不是本次要發明的模式：像 `statusOptions`（`Schedule.vue` L425-430）這種選項固定、不太會變的清單就直接寫死在 `<script setup>` 頂部的常數陣列；像 `resources.operations`（跑馬燈製程清單）這種「內容會變、要從後端主檔拿」的才走 `onMounted` + axios 動態抓。這正好對應排班系統的「`shift_presets`/`task_tags`/`zones` 動態抓 API，欄位結構手刻」的定案精神——這個既有專案本來就是這樣分野的，不需要發明新規則，照抄 `resources.xxx` + `onMounted` 這套即可。

**結論**：排班表單要做的「下拉選單/多選標籤選項內容動態抓 API」，直接照抄上述既有慣例——`resources.zones`/`resources.shiftPresets`/`resources.taskTags` 命名、`onMounted` 內用 `axios.get` 打對應端點、`BFormSelect`/`BFormCheckboxGroup`/`Multiselect` 視選項數量與是否需要搜尋而定，`:options` 直接綁 `resources.xxx`，不需要另外設計新的資料流模式。

### 研究二：新增 feature module 的既有慣例、單一 view vs 多個 view 的判斷

已讀取 `mes/CLAUDE.md`（全文）與 `mes/src/router/index.js`（全文）：

- `mes/CLAUDE.md` L37 明講：「Adding a feature: create `src/views/<name>/`, add route to `src/router/index.js`, add nav item to `App.vue`」——這是本專案唯一寫明的新增 feature 流程，排班系統要遵循。
- `router/index.js` 顯示既有 feature module 組織方式：`/qa`、`/maintain`、`/old-erp` 都是「一個父路由（有自己的 layout shell 元件，如 `Qa.vue`/`Maintain.vue`）+ 多個 children route，各自對應一個獨立 `.vue` 檔案」的樹狀結構，不是「一個巨型 view 內部用 if/tab 切換全部子功能」。
- **關鍵先例（已讀取原始碼確認）**：`mes/src/views/qa/SelfCheck.vue`（195 行）與 `mes/src/views/qa/OptSelfCheck.vue`（151 行）——這兩個是同一大功能領域（自主檢驗）底下、業務邏輯高度相似但**完全獨立**的兩個 view 檔案（各自的 `<template>`/`<script setup>` 都是獨立寫死，import 清單幾乎相同但沒有抽出共用元件或 composable），對應「一般自主檢驗」與「光篩機自主檢驗」兩種情境。這證明**這個專案處理「同一大功能、多個相似但有差異的子情境」時，既有先例是拆成多個獨立 view 檔案，而不是一個 view 內部用條件判斷切換**，也沒有預先抽共用 composable（即使程式碼有明顯重複），符合本專案 AHA 原則（三次重複、用法穩定才抽象）——這只是兩個，還沒到「值得抽共用邏輯」的門檻。
- 對照 PRD 已定案的排班系統需求：三課（打頭課／夾尾割尾課／輾牙課）UI 差異不小（PRD 3.1-3.3 節：欄位組合、Tab 配置、任務標籤內容都不同，夾尾割尾課本身又要再分兩個 Tab），比 `SelfCheck.vue`/`OptSelfCheck.vue` 的差異更大。

### 候選方案

**方案 A：三個獨立 view（`HeadingSchedule.vue`／`TrimCutSchedule.vue`／`ThreadRollingSchedule.vue`），路由 `/staff-schedule` 為父路由 + children，比照 `qa`/`maintain` 現有樹狀結構**

- 優點：
  - 直接對應 `SelfCheck.vue`/`OptSelfCheck.vue` 這個既有先例，是「這個專案處理相似但有差異的子功能」的既定作法，團隊審 code 時的心智模型一致，不需要重新學一套組織方式。
  - 每課的表單結構、Tab 配置差異（尤其夾尾割尾課的雙 Tab）可以各自完全自由發揮，不用遷就一個共用容器元件的介面設計，改一課不會不小心動到另外兩課。
  - 完全符合 PRD 8.1 節「頁面內以課別切換（如 tab 或內部路由參數）」的措辞，用 Vue Router 的 children route 做課別切換，本身就是最自然的路由設計。
- 缺點：
  - 三個 view 之間如果有共用邏輯（例如「近30天排班次數最多」的 Quick Pick 面板呼叫、加班快速按鈕計算邏輯），需要各自 import 同一個 shared component/composable，如果沒有紀律容易各自重複貼一份程式碼（`SelfCheck.vue`/`OptSelfCheck.vue` 就是這樣沒有抽共用，本專案目前對此似乎不介意，但排班系統的重複邏輯量看起來比自主檢驗多，值得多留意）。
  - 三個檔案分別要各自加 router children + `App.vue` 導覽項目，設定的樣板碼會重複三次。

**方案 B：一個 `StaffSchedule.vue` view，內部用 `department_id` 或 tab state 切換要 render 哪個課別的內容，三課的表單細節各自抽成 `HeadingScheduleForm.vue`/`TrimCutScheduleForm.vue`/`ThreadRollingScheduleForm.vue` 之類的子元件，由外層 `StaffSchedule.vue` 依 tab 決定要顯示哪個**

- 優點：
  - 路由只需要一個 `/staff-schedule`，導覽列只需要一個項目，比方案 A 少一層 router children 的樣板碼。
  - 共用的「課別 Tab 導覽」邏輯只需要寫一次（在外層 view），不會被複製三份。
- 缺點：
  - 這個專案目前**沒有這種「單一 view + 內部依業務維度切換子元件」的既有先例**——本專案既有的 view 切換都是靠 Vue Router 的 children route（`qa`/`maintain`/`old-erp`），不是靠 view 內部的 tab state 決定要 render 哪個子元件；用這個模式等於在這個專案裡開一個新的組織慣例，跟 `SelfCheck.vue`/`OptSelfCheck.vue` 的既有先例不一致。
  - 如果外層 `StaffSchedule.vue` 還要處理「共用元件（`ScheduleGrid`/`ShiftPresetSelector`/`TaskTagMultiSelect`）該傳哪些 props 給哪個課別的子元件」，這個外層容器本身的職責會變複雜，容易變成一個什麼都要知道一點的「上帝元件」，跟 `feature-slice-architecture.md`「views/ 只組合元件，不寫業務邏輯」的原則有摩擦——雖然這個 rule 檔主要規範的是有 TypeScript/FSD 的 `work/`/新專案慣例，`mes/CLAUDE.md` 本身沒有這條規範，但用 Vue Router children 讓每個課別各自一個 view、狀態切換交給路由本身處理，本來就比 view 內部手動管理 tab state 更輕量。

### 建議（僅供參考，非定案）

建議採**方案 A**（三個獨立 view + router children）。理由：

- 這是這個專案唯一有直接先例可循的模式（`qa`/`maintain`/`old-erp` 的路由樹狀結構，以及 `SelfCheck.vue`/`OptSelfCheck.vue` 「相似但獨立」的具體先例），不需要在 `mes` 這個沒有既有分層規範、以 Plain JS 手刻為主的專案裡發明新的組織方式，最符合 `mes/CLAUDE.md` L37 講的既定流程。
- PRD 三課差異（尤其夾尾割尾課要再分兩個 Tab）比 `SelfCheck.vue`/`OptSelfCheck.vue` 的差異更明顯，各自獨立 view 讓每課的表單可以照 PRD 3.1-3.3 節的實際樣式自由手刻，不需要遷就一個共用容器的介面設計。
- 共用元件（`ScheduleGrid`/`ShiftPresetSelector`/`OvertimeQuickButtons`/`EmployeeQuickPickPanel`/`TaskTagMultiSelect`/`ExceptionModal`，PRD 8.1 節已列出）可以各自放在 `src/views/staff-schedule/components/` 這類共用目錄下，被三個獨立 view 各自 import，這個做法跟方案 A／B 都不衝突，是獨立於本節決策的另一件事——不管選哪個方案，這批共用元件都要建。

---

## 附註：本文件未觸及、留給使用者後續決策的事項

- 問題一的介面/實作細節（method 簽章、要不要支援歷史版本）本文件只給方向，具體設計待使用者拍板後再展開。
- 問題二三個候選架構本期都不執行，本文件只是先把選項攤開，供日後真正要做時參考，不代表現在要選定其中一個。
- 問題三的三個共用元件（`ScheduleGrid` 等）內部設計本文件未涉及，只確認「動態選項」與「view 組織方式」兩件事。
