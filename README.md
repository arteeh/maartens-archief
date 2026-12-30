# Maartens Archief

A self-hosted, zero-dependency genealogy web app backed by SQLite (`node:sqlite`) and an HTML5 Canvas family tree viewer.

## Running

```bash
podman compose up -d --build
```

The app listens on `http://127.0.0.1:8450` and stores its database and media under `./data/`.
