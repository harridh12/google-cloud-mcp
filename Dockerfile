FROM node:22-alpine AS builder

RUN npm install -g pnpm

WORKDIR /app

COPY package.json pnpm-lock.yaml ./

RUN pnpm install

COPY . .

RUN npx tsc && mkdir -p dist/services/monitoring/ && cp src/services/monitoring/*.md dist/services/monitoring/ || true



FROM node:22-alpine

WORKDIR /app

COPY --from=builder /app/dist ./dist

COPY --from=builder /app/node_modules ./node_modules

COPY --from=builder /app/package.json ./package.json

ENV PORT=8080

EXPOSE 8080

CMD ["node", "dist/index.js"]