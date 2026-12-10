FROM node:24-bookworm-slim

WORKDIR /app

ENV NODE_ENV=production \
    BOT_DATA_DIR=/var/lib/posadmin-bot

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# Environment values arrive at runtime and must never be copied into an image.
COPY index.js request-number.js ./

# Docker initializes the named volume from this writable, private directory.
RUN mkdir -p /var/lib/posadmin-bot \
    && chown node:node /var/lib/posadmin-bot \
    && chmod 0700 /var/lib/posadmin-bot

USER node

CMD ["node", "index.js"]
