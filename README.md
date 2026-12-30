# Maartens Archief

A self-hosted, zero-dependency genealogy web app backed by SQLite (`node:sqlite`) and an HTML5 Canvas family tree viewer, with role-based access control (`public`, `reader`, `admin`) and server-side Dutch AVG/GDPR privacy filtering for unauthenticated visitors.

## Running

```bash
podman compose up -d --build
```

The app listens on `http://127.0.0.1:8450` and stores `family.db`, `auth.db`, and media under `./data/`.

## User & Token Management

Accounts and API tokens are stored in `data/auth.db` (separate from `family.db`). Fresh installs fail closed with no default accounts; bootstrap an admin via CLI:

```bash
podman exec family-tree node scripts/manage_users.mjs create-user --username admin --role admin --display-name "Administrator" --generate --must-change
podman exec family-tree node scripts/manage_users.mjs list-users
podman exec family-tree node scripts/manage_users.mjs reset-password --username admin --generate --must-change
podman exec family-tree node scripts/manage_users.mjs create-token --username admin --label "Automation"
```

## Reverse Proxy Configuration

Set `TRUST_PROXY=true` when serving behind a local reverse proxy or Cloudflare Tunnel (the container binds only to `127.0.0.1:8450`). HTTPS requests automatically enable `Strict-Transport-Security` and `__Host-` `Secure` session cookies.
