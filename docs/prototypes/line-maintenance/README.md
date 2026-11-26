# LINE 維護頁改版原型（2026-11-26，丟棄用）

定案 D：左側群組清單（取自 A）＋右側精簡卡片（取自 C）。票：#420、#421，母票 #413。

| 檔案 | 內容 |
|---|---|
| `d-groups.png` | D 版群組分頁：左清單、右卡片、「只有勾的人不留」勾了一人 |
| `d-translate-logs.png` | 群組翻譯分頁：分段切換、最近翻譯加發話人欄、「不記錄」、失敗展開 |
| `a.png` `b.png` `c.png` | 沒選上的 A 左清單右設定／B 表格展開／C 卡片全攤開，留作對照 |
| `prototype.patch` | 原型程式碼（mes 分支 `proto/line-maintenance-layout` 的 commit） |

看原型：在 mes 套用 patch 後開 `/mes/maintain/line?layout=d`（底部浮動列或左右鍵切換舊版／A／B／C／D）。

```bash
git fetch origin prototype-assets
git -C mes switch -c proto/line-maintenance-layout main
git show origin/prototype-assets:docs/prototypes/line-maintenance/prototype.patch | git -C mes am
```

原型的「翻譯內容要不要留下」與發話人是假資料；只參考排法，正式版依專案規範重寫。
