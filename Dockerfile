FROM node:24-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund

COPY tsconfig.json ./
COPY src ./src

CMD ["node", "--use-system-ca", "./node_modules/tsx/dist/cli.mjs", "src/index.ts"]
