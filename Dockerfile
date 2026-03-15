# ─────────────────────────────────────────────────────────────────────────────
# Stage 1 — development
# ─────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS development

WORKDIR /app

RUN apk add --no-cache libc6-compat

COPY package*.json ./

# npm install em vez de npm ci — não exige package-lock.json sincronizado
RUN npm install

COPY . .

EXPOSE 3333

CMD ["node", "ace", "serve", "--watch"]


# ─────────────────────────────────────────────────────────────────────────────
# Stage 2 — builder
# ─────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

RUN apk add --no-cache libc6-compat

COPY package*.json ./
RUN npm install

COPY . .

RUN node ace build --production


# ─────────────────────────────────────────────────────────────────────────────
# Stage 3 — runner (produção)
# ─────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3333
ENV HOST=0.0.0.0

RUN apk add --no-cache libc6-compat dumb-init

COPY package*.json ./
RUN npm install --omit=dev

COPY --from=builder /app/build ./build

EXPOSE 3333

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "build/server.js"]