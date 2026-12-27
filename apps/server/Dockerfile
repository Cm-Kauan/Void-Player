# Imagens de produção da API. O contexto é a raiz do repositório.
FROM node:22.24.0-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl

FROM base AS build
RUN npm install -g pnpm@10.28.0
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile --filter vortex --filter "@vortex/server..."
RUN pnpm prepare:code && pnpm --filter @vortex/server build
RUN pnpm --filter @vortex/server deploy --prod --legacy /app

# Aplica as migrações e termina. Precisa do Prisma completo, que a API não leva.
FROM build AS migrate
WORKDIR /repo/apps/server
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]

FROM base AS api
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3333
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3333
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3333/health/ready').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/index.js"]
