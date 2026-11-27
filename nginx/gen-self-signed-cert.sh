#!/bin/sh
# 測試環境 https 用的自簽憑證：手機網頁要開鏡頭（網頁內錄影）一定要 https。
# 放在 volume 裡只產生一次，重新 build 不會換憑證，手機不用每次重新按「繼續前往」。
set -eu
CERT_DIR=/etc/nginx/certs
[ -f "$CERT_DIR/edge.crt" ] && exit 0
mkdir -p "$CERT_DIR"
openssl req -x509 -nodes -newkey rsa:2048 -days 3650 \
  -keyout "$CERT_DIR/edge.key" -out "$CERT_DIR/edge.crt" \
  -subj "/CN=screw-project-dev" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
