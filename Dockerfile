FROM node:24-bookworm-slim AS build
WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --include=dev

COPY next.config.ts eslint.config.mjs postcss.config.mjs tsconfig.json ./
COPY app ./app
COPY assets ./assets
COPY components ./components
COPY lib ./lib
COPY public ./public

ARG SITE_NOINDEX=false
ARG GOOGLE_SITE_VERIFICATION
ARG YANDEX_SITE_VERIFICATION
ARG NEXT_PUBLIC_YANDEX_METRIKA_ID
RUN POSADMIN_DOCKER_BUILD=1 npm run build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    POSADMIN_DATA_DIR=/var/lib/posadmin

RUN install -d -o node -g node -m 0700 /var/lib/posadmin

COPY --from=build --chown=node:node /app/.next-build/standalone ./
COPY --from=build --chown=node:node /app/.next-build/static ./.next-build/static
COPY --from=build /app/public ./public
COPY --from=build /app/assets ./assets
COPY scripts/check-seo.mjs scripts/purge-leads.mjs ./scripts/
COPY lib/admin-db.ts lib/lead-records.ts lib/legal-content.ts lib/privacy-config.ts ./lib/

USER node
EXPOSE 3000
CMD ["node", "server.js"]
