#!/usr/bin/env node
import path from 'node:path';
import { openAuthDb, generateSecurePassword, validatePassword } from '../auth.mjs';

const ROOT_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT_DIR, 'data');
const AUTH_DB_PATH = process.env.AUTH_DB_PATH || path.join(DATA_DIR, 'auth.db');

function parseArgs(argv) {
  const args = argv.slice(2);
  const cmd = args[0] || '';
  const opts = {};
  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = args[i + 1];
      if (!next || next.startsWith('--')) {
        opts[key] = true;
      } else {
        opts[key] = next;
        i++;
      }
    }
  }
  return { cmd, opts };
}

function usage() {
  console.log(`Usage:
  node scripts/manage_users.mjs create-user --username <name> --role admin|reader [--display-name "..."] [--password-env VAR | --generate] [--must-change]
  node scripts/manage_users.mjs reset-password --username <name> [--password-env VAR | --generate] [--must-change]
  node scripts/manage_users.mjs create-token --username <name> --label "..." [--expires-days N | --no-expiry]
  node scripts/manage_users.mjs list-users
`);
}

function resolvePassword(opts) {
  if (opts['password-env']) {
    const envName = String(opts['password-env']);
    const val = process.env[envName];
    if (!val) {
      throw new Error(`Environment variable ${envName} is empty or unset`);
    }
    validatePassword(val);
    return { password: val, generated: false };
  }
  if (opts.generate) {
    return { password: generateSecurePassword(20), generated: true };
  }
  throw new Error('Provide either --password-env VAR or --generate');
}

async function main() {
  const { cmd, opts } = parseArgs(process.argv);
  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    usage();
    process.exit(0);
  }

  const auth = openAuthDb(AUTH_DB_PATH);
  try {
    if (cmd === 'list-users') {
      const users = auth.listUsers();
      if (!users.length) {
        console.log('No users configured.');
      } else {
        for (const u of users) {
          console.log(
            `#${u.id}\t${u.username}\trole=${u.role}\tactive=${u.is_active ? 1 : 0}\tmust_change=${u.must_change_password ? 1 : 0}\tsessions=${u.active_sessions}\tdisplay="${u.display_name}"`
          );
        }
      }
      return;
    }

    if (cmd === 'create-user') {
      if (!opts.username || !opts.role) {
        throw new Error('--username and --role are required');
      }
      const { password, generated } = resolvePassword(opts);
      const user = await auth.createUser({
        username: opts.username,
        displayName: opts['display-name'] || opts.username,
        role: opts.role,
        password,
        mustChangePassword: Boolean(opts['must-change']),
        actor: null,
        ip: 'cli',
      });
      console.log(`Created user #${user.id}: username=${user.username} role=${user.role} must_change=${user.must_change_password ? 1 : 0}`);
      if (generated) {
        console.log(`GENERATED_PASSWORD=${password}`);
      }
      return;
    }

    if (cmd === 'reset-password') {
      if (!opts.username) throw new Error('--username is required');
      const existing = auth.findUserByUsername(opts.username);
      if (!existing) throw new Error(`User not found: ${opts.username}`);
      const { password, generated } = resolvePassword(opts);
      await auth.updateUser({
        id: existing.id,
        resetPassword: password,
        mustChangePassword: opts['must-change'] ? true : existing.must_change_password,
        actor: null,
        ip: 'cli',
      });
      console.log(`Password reset for ${existing.username} (all existing sessions and API tokens revoked)`);
      if (generated) {
        console.log(`GENERATED_PASSWORD=${password}`);
      }
      return;
    }

    if (cmd === 'create-token') {
      if (!opts.username) throw new Error('--username is required');
      const existing = auth.findUserByUsername(opts.username);
      if (!existing) throw new Error(`User not found: ${opts.username}`);
      const res = auth.createToken({
        userId: existing.id,
        label: opts.label || 'CLI Token',
        expiresInDays: opts['no-expiry'] ? null : (opts['expires-days'] ? Number(opts['expires-days']) : undefined),
        actor: null,
        ip: 'cli',
      });
      console.log(`Created API token #${res.record.id} for ${existing.username} (prefix=${res.record.token_prefix})`);
      console.log(`API_TOKEN=${res.token}`);
      return;
    }

    throw new Error(`Unknown command: ${cmd}`);
  } finally {
    auth.close();
  }
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
