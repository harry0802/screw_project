---
name: pack-discussion-context
description: 把一段討論文字（如 spec、ticket 分票規劃、research 結論）連同文字裡提到的檔案路徑一起打包成單一 Markdown 檔，路徑對應的實際程式碼會用 repomix 抓出來附在後面。Use when 使用者要把 mattpocock-skills 產生的 spec/ticket/research 討論丟給外部 AI 做二次驗證、白話文解釋，或提到「打包上下文」「附上檔案」「丟給其他 AI 看」等需求。
---

# Pack Discussion Context

## 使用時機

使用者貼出一段內容（通常是 spec、ticket 拆分、research 筆記），裡面穿插討論文字與檔案路徑（例如 `laravel/config/machine_zones.php`、`mes/src/views/staff-schedule/lib/schemas.ts`），想要一個檔案同時包含「討論原文」與「這些路徑實際的程式碼」，方便貼給其他 AI 工具做二次驗證或翻譯白話文。

## 使用方式

1. 把使用者貼的討論文字寫入暫存檔（用 Write 工具存到 scratchpad，例如 `discussion.md`）。
2. 執行打包腳本：

```bash
node .claude/skills/pack-discussion-context/scripts/pack-discussion.mjs <討論文字檔案路徑> [--out 輸出路徑]
```

3. 腳本會：
   - 用正則抓出文字裡 `laravel/`、`mes/`、`work/` 開頭、且在磁碟上實際存在的檔案或目錄路徑
   - 依 context 分組，`work` context 優先沿用既有的 `work/scripts/repomix.mjs`（含模組別名、`--compress`），`laravel`/`mes` 沒有專屬 wrapper 則直接呼叫 `npx repomix --include ... --style markdown`
   - 把「討論原文」+ 各 context 的程式碼上下文，依序合併成一個 Markdown 檔，預設輸出到repo 根目錄的 `.ai-context/discussion-bundle-<timestamp>.md`
4. 把輸出檔案路徑回報給使用者，讓他直接複製整份內容貼去其他 AI。

## 限制與注意事項

- 只認得「含路徑分隔線 `/` 且看起來像檔案/目錄」的字串（要有副檔名，或以 `laravel/`、`mes/`、`work/` 開頭）。裸元件名（如 `MachineRangeSelect`）、裸模組別名（如單獨提到 `core`、`working`）不會被自動解析成路徑，會被忽略——使用者若想帶入這類項目，需在討論文字裡至少寫一次完整路徑。
- 路徑必須在磁碟上真的存在才會被打包，避免把打錯字/過期路徑硬塞進 repomix 導致報錯。
- 若討論文字裡完全沒抓到有效路徑，腳本仍會輸出一份只含討論原文的檔案，並提示「僅輸出討論原文」，不會直接失敗。
- `work` context 的打包沿用專案既有的 `work/scripts/repomix.mjs`（見該檔案的 `ALIASES`），若之後 `laravel/`、`mes/` 也做了類似 wrapper，應優先改用該 wrapper 而非本 skill 內建的 fallback `npx repomix` 呼叫。
