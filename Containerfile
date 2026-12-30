FROM docker.io/library/node:24-alpine

RUN apk add --no-cache ffmpeg curl

WORKDIR /app

COPY server.mjs schema.sql ./
COPY public ./public

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8450 \
    DATA_DIR=/app/data \
    TZ=Europe/Amsterdam

EXPOSE 8450

CMD ["node", "server.mjs"]
