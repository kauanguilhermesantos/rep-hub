# Etapa 1 - Build (instala tudo, inclusive dependências de desenvolvimento)
FROM node:22-alpine AS build

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

# Endereço do backend visto pelo servidor do Next (o proxy de /api em next.config.ts, fixado no build)
ARG BACKEND_URL

ENV BACKEND_URL=$BACKEND_URL

RUN npm run build

# Etapa 2 - Execução: só a saída standalone do Next, sem node_modules de desenvolvimento
FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public

USER node

EXPOSE 3000

# O server.js do standalone escuta em HOSTNAME:PORT
ENV HOSTNAME=0.0.0.0 PORT=3000

CMD ["node", "server.js"]
