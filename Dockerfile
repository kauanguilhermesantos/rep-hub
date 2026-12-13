FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

# Endereço do backend visto pelo servidor do Next (o proxy de /api em next.config.ts)
ARG BACKEND_URL

ENV BACKEND_URL=$BACKEND_URL

RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]