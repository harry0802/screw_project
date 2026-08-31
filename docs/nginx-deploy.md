# Nginx 前端部署指南

> 給前端工程師看的，只包含你會用到的東西。

---

## 重要檔案位置

| 路徑 | 用途 |
|------|------|
| `/etc/nginx/nginx.conf` | 主設定檔 |
| `/etc/nginx/sites-available/` | 寫設定的地方 |
| `/etc/nginx/sites-enabled/` | 實際生效的設定（從 sites-available link 過來） |
| `/var/log/nginx/access.log` | 請求 log |
| `/var/log/nginx/error.log` | 錯誤 log |

---

## 附件：nginx-info.sh

部署前跑一次，自動偵測環境、五層驗證、通過才部署。

```bash
#!/bin/bash

# === 自動偵測環境 ===
PROJECT=$(basename "$PWD")
USER=$(whoami)
IP=$(ip a | grep "inet " | grep "scope global" | grep -v "docker\|virbr\|br-" | awk '{print $2}' | cut -d'/' -f1 | head -1)
ROOT=$(sudo nginx -T 2>/dev/null | grep -B50 "location \^~ /$PROJECT/" | grep "root " | awk '{print $2}' | tr -d ';' | tail -1)
DEST="$ROOT/$PROJECT"

echo "=== 你的環境 ==="
echo ""
echo "📌 主機名稱：$(hostname)"
echo "📌 USER：$USER"
echo "📌 IP：$IP"
echo "📌 目前所在目錄：$PWD"
echo "📌 目前專案名稱：$PROJECT"
echo ""

# === 五層驗證 ===

# 1. 確認有 dist/（有 build 才能部署）
if [ ! -d "dist" ]; then
  echo "❌ 找不到 dist/，請先執行 npm run build"
  exit 1
fi

# 2. 確認 nginx 存在（確認在 server 上）
if ! command -v nginx &>/dev/null; then
  echo "❌ 你在本機，請 ssh 到 server 再執行"
  exit 1
fi

echo "✅ 你在 server 上（nginx 存在）"
echo ""

# 3. 確認 ROOT 有抓到
if [ -z "$ROOT" ]; then
  echo "❌ 無法從 nginx config 找到對應的 root 路徑"
  echo ""
  echo "nginx 現有的 location："
  sudo nginx -T 2>/dev/null | grep "location \^~" | awk '{print $3}' | tr -d '{'
  exit 1
fi

# 4. 確認 nginx config 有 location
HAS_NGINX=$(sudo nginx -T 2>/dev/null | grep "location \^~ /$PROJECT/")
if [ -z "$HAS_NGINX" ]; then
  echo "❌ nginx config 找不到 location ^~ /$PROJECT/"
  echo ""
  echo "nginx 現有的 location："
  sudo nginx -T 2>/dev/null | grep "location \^~" | awk '{print $3}' | tr -d '{'
  exit 1
fi

# 5. 確認實體資料夾存在
if [ ! -d "$DEST" ]; then
  echo "❌ 實體資料夾不存在：$DEST"
  echo ""
  echo "nginx app 目錄下的資料夾："
  ls "$ROOT"
  exit 1
fi

# === 全部通過，印出部署指令 ===
echo "✅ 驗證通過"
echo ""
echo "📦 所有可部署的專案："
sudo nginx -T 2>/dev/null | grep "location \^~" | awk '{print $3}' | tr -d '{' | while read LOC; do
  HAS_TF=$(sudo nginx -T 2>/dev/null | grep -A5 "location \^~ $LOC" | grep "try_files")
  [ -n "$HAS_TF" ] && echo "   $LOC"
done
echo ""
echo "🎯 部署指令："
echo ""
echo "   sudo rsync -avz --no-g --chmod=D775,F775 --delete dist/ $DEST/"
```

輸出範例（驗證通過）：
```
=== 你的環境 ===

📌 主機名稱：app
📌 USER：harry
📌 IP：192.168.1.8
📌 目前所在目錄：/home/harry/vue-dev/work/mes
📌 目前專案名稱：mes

✅ 你在 server 上（nginx 存在）

✅ 驗證通過
🎯 部署到：/usr/share/nginx/app/mes

sending incremental file list
...
```

輸出範例（驗證失敗）：
```
✅ 你在 server 上（nginx 存在）

❌ nginx config 找不到 location ^~ /vue-mes/

nginx 現有的 location：
/eip/
/mes/
/work/

👆 確認專案名稱是否與上面一致
```

---

## 第一次部署流程

### 1. 確認現有設定

```bash
# 找設定檔位置 & 語法檢查
sudo nginx -t

# 查看所有生效中的設定（root、server_name、port 都在這）
sudo nginx -T | grep -E "root|server_name|listen"

# 查看有哪些網站設定
ls /etc/nginx/sites-available/
ls /etc/nginx/sites-enabled/
```

### 2. 把 nginx-info.sh 存到 server

```bash
nano ~/nginx-info.sh
# 把上面的 script 貼進去，存檔
chmod +x ~/nginx-info.sh
```

### 3. 部署目的地資料夾要先設好 SGID + 正確 group（只需做一次）

新建的專案資料夾第一次部署前，先確認 `/usr/share/nginx/app/<project>/` 有設 SGID、group 是 `nginx`，不然就算部署指令帶了 `--chmod`，group 還是可能因為 `sudo` 執行而變成 `root`：

```bash
sudo mkdir -p /usr/share/nginx/app/$PROJECT
sudo chown -R $(whoami):nginx /usr/share/nginx/app/$PROJECT
sudo chmod g+s /usr/share/nginx/app/$PROJECT
```

### 4. 部署

```bash
npm run build
bash ~/nginx-info.sh
# script 會印出部署指令，確認正確後自己複製貼上跑
```

### 5. 確認檔案有傳進去

```bash
# PROJECT 為你的專案名稱，例如 mes、work、eip
ls -la /usr/share/nginx/app/$PROJECT
# 應該看到 index.html, assets/ 等，owner:group 是 <你>:nginx，權限 775
```

---
## 之後每次重新部署

```bash
npm run build
bash ~/nginx-info.sh
# 複製 script 印出的指令貼上跑
```

---

## 日常指令速查

```bash
# 查看目前所有生效的設定值
sudo nginx -T

# 只看關鍵參數
sudo nginx -T | grep -E "root|server_name|listen"

# 語法檢查
sudo nginx -t

# 套用設定（改完 config 用這個，不中斷服務）
sudo systemctl reload nginx

# 查看狀態
sudo systemctl status nginx

# 啟動 / 停止
sudo systemctl start nginx
sudo systemctl stop nginx

# 即時看 log（出問題時用）
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/nginx/access.log
```

---

## 注意事項

- 改完 config 一定要先跑 `sudo nginx -t` 確認語法，沒問題再 `reload`
- 用 `reload` 不要用 `restart`，`restart` 會短暫中斷服務
- SPA（React / Vue）一定要加 `try_files $uri $uri/ /index.html`，不然 route 重新整理會 404
- `rsync --delete` 會刪掉目的地多餘的舊檔，確保部署乾淨
- 專案資料夾名稱需與 nginx location 名稱一致，否則 script 會警告
- 團隊統一權限標準是 **775**，部署指令已內建 `--chmod=D775,F775`，不需要事後手動 chmod
- 目的地資料夾若沒設 **SGID**（`chmod g+s`），即使指令帶 `--chmod`，只要用 `sudo` 執行 rsync，檔案的 **group** 仍可能被設成 `root`（因為 `--no-g` 不保留來源 group，未設 SGID 時新檔案 group 會取執行者的 primary group，也就是 root）。新專案第一次部署前務必照步驟 3 先設好。

https://ithelp.ithome.com.tw/m/articles/10355714

[https://wangchujiang.com/nginx-tutorial/#%E5%AE%89%E8%A3%85](https://github.com/jaywcjlove/nginx-tutorial)
