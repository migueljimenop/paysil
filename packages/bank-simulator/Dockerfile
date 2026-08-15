FROM node:20-alpine AS builder
RUN npm i -g pnpm@9
WORKDIR /app
COPY pnpm-workspace.yaml package.json ./
COPY packages/shared ./packages/shared
COPY packages/bank-simulator ./packages/bank-simulator
RUN pnpm install --filter @paysil/bank-simulator... 2>/dev/null || pnpm install
RUN pnpm --filter @paysil/shared build && pnpm --filter @paysil/bank-simulator build

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
ENV NODE_ENV=production
CMD ["node", "/app/packages/bank-simulator/dist/main.js"]
