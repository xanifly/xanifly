FROM oven/bun:1-debian AS bun-bin

FROM node:22-bookworm-slim

COPY --from=bun-bin /usr/local/bin/bun /usr/local/bin/bun
COPY --from=bun-bin /usr/local/bin/bunx /usr/local/bin/bunx

WORKDIR /app

COPY package.json ./
RUN bun install

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000

CMD ["sh", "-c", "node ./node_modules/.bin/xql push main || echo '[startup] xql push main failed'; exec node .xanix/index.js"]
