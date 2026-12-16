FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json ./
RUN npm install --include=dev

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000

CMD ["sh", "-c", "node ./node_modules/.bin/xql push main || echo '[startup] xql push main failed'; exec node .xanix/index.js"]
