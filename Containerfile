FROM docker.io/library/node:24-alpine

RUN apk add --no-cache ffmpeg curl

WORKDIR /app

COPY server.mjs auth.mjs privacy.mjs connection.mjs openapi.mjs schema.sql ./
COPY scripts/manage_users.mjs ./scripts/manage_users.mjs
COPY public ./public

ENV NODE_ENV=production \
    NODE_OPTIONS=--max-old-space-size=320 \
    HOST=0.0.0.0 \
    PORT=8450 \
    DATA_DIR=/app/data \
    TZ=Europe/Amsterdam

EXPOSE 8450

CMD ["node", "server.mjs"]
