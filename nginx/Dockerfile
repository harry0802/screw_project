# Edge nginx image：組裝 work + mes 的 build 產物，build context 必須是 ~/docker-test 根目錄
# node 版本要跟本機開發一致（npm 11）：npm 10 對 optional peer dep 的鎖檔判斷不同，npm ci 會誤報缺套件
FROM node:24-alpine AS work-build
RUN apk add --no-cache git
WORKDIR /app
COPY work/package.json work/package-lock.json ./
RUN npm ci
COPY work/. .
RUN npm run build

FROM node:24-alpine AS mes-build
WORKDIR /app
COPY mes/package.json mes/package-lock.json mes/.npmrc ./
RUN npm ci
COPY mes/. .
RUN npm run build

FROM nginx:alpine
RUN apk add --no-cache openssl
COPY nginx/gen-self-signed-cert.sh /docker-entrypoint.d/05-gen-self-signed-cert.sh
COPY nginx/edge.conf /etc/nginx/conf.d/default.conf
COPY --from=work-build /app/dist /usr/share/nginx/html/work
COPY --from=mes-build /app/dist /usr/share/nginx/html/mes
