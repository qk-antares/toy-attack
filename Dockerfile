FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/shared-sim/package.json packages/shared-sim/
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/
RUN npm install --no-audit --no-fund
COPY packages ./packages
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared-sim/package.json ./packages/shared-sim/
COPY --from=builder /app/packages/shared-sim/dist ./packages/shared-sim/dist
COPY --from=builder /app/packages/server/package.json ./packages/server/
COPY --from=builder /app/packages/server/dist ./packages/server/dist
COPY --from=builder /app/packages/client/dist ./packages/client/dist
VOLUME ["/app/data"]
ENV TOY_ATTACK_DATA_FILE=/app/data/world-state.json
EXPOSE 3000
CMD ["node", "packages/server/dist/index.js"]
