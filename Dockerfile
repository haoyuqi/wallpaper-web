# syntax=docker/dockerfile:1
FROM node:26.12.1-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm install --global npm@11.20.0 --no-audit --no-fund \
    && npm ci --no-audit --no-fund
COPY . .
ARG ASSET_URL
ARG ASSET_PRECONNECT=true
ARG ASSET_BROTLI=true
# Set explicit file and directory modes before copying to the Nginx image.
RUN npm run build \
    && find dist -type d -exec chmod 0755 {} + \
    && find dist -type f -exec chmod 0644 {} +

FROM nginx:1.31.5-alpine AS production

ENV API_UPSTREAM=http://wallpaper-api:8080
COPY docker/default.conf.template /etc/nginx/templates/default.conf.template
COPY docker/precompressed.conf /etc/nginx/precompressed.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
