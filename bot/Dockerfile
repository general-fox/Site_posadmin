FROM node:24-bookworm-slim

WORKDIR /app

ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# The bot only imports its installed packages; no local media files are read.
# Environment values arrive at runtime and must never be copied into an image.
COPY index.js ./

USER node

CMD ["node", "index.js"]
