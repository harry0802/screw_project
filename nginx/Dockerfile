# Edge nginx image：組裝 work + mes 的 build 產物，build context 必須是 ~/docker-test 根目錄
FROM node:22-alpine AS work-build
RUN apk add --no-cache git
WORKDIR /app
COPY work/package.json work/package-lock.json ./
RUN npm ci
COPY work/. .
RUN npm run build

FROM node:22-alpine AS mes-build
WORKDIR /app
COPY mes/package.json mes/package-lock.json mes/.npmrc ./
RUN npm ci
COPY mes/. .
RUN npm run build

FROM nginx:alpine
COPY nginx/edge.conf /etc/nginx/conf.d/default.conf
COPY --from=work-build /app/dist /usr/share/nginx/html/work
COPY --from=mes-build /app/dist /usr/share/nginx/html/mes
