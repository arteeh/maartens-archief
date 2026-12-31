import { t, formatNumber } from './i18n.js';

const authState = {
  role: 'public', // 'public' | 'reader' | 'admin'
  user: null,
  csrfToken: null,
  privacyContact: '',
};

let onSessionExpiredCb = null;
let onMustChangePasswordCb = null;
let showToastCb = () => {};

export function configureAuthCallbacks({ onSessionExpired, onMustChangePassword, showToast } = {}) {
  if (onSessionExpired) onSessionExpiredCb = onSessionExpired;
  if (onMustChangePassword) onMustChangePasswordCb = onMustChangePassword;
  if (showToast) showToastCb = showToast;
}

export function getAuthState() {
  return authState;
}

export function setAuthState({ role = 'public', user = null, csrfToken = null, privacyContact = '' } = {}) {
  authState.role = role || 'public';
  authState.user = user || null;
  authState.csrfToken = csrfToken || null;
  if (privacyContact !== undefined) authState.privacyContact = privacyContact || '';
}

export function isAdmin() {
  return authState.role === 'admin';
}

export function isReader() {
  return authState.role === 'reader';
}

export function isAuthenticated() {
  return authState.role === 'admin' || authState.role === 'reader';
}

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function generateClientPassword(length = 18) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^-_=+';
  const limit = Math.floor(256 / alphabet.length) * alphabet.length;
  const out = [];
  const buf = new Uint8Array(length * 2);
  while (out.length < length) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length && out.length < length; i++) {
      if (buf[i] < limit) {
        out.push(alphabet[buf[i] % alphabet.length]);
      }
    }
  }
  return out.join('');
}

async function copyToClipboard(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      const orig = btn.textContent;
      btn.textContent = t('auth.copied');
      setTimeout(() => { btn.textContent = orig; }, 1600);
    }
  } catch {
    showToastCb(t('auth.copy'));
  }
}

export async function apiFetch(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});
  if (method !== 'GET' && method !== 'HEAD' && authState.csrfToken) {
    headers.set('X-CSRF-Token', authState.csrfToken);
  }
  const res = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: 'same-origin',
  });

  if (res.status === 401 && isAuthenticated() && !String(url).startsWith('/api/auth/login')) {
    if (onSessionExpiredCb) onSessionExpiredCb();
  } else if (res.status === 403) {
    try {
      const cloned = res.clone();
      const data = await cloned.json();
      if ((data?.code === 'MUST_CHANGE_PASSWORD' || data?.error === 'password_change_required') && onMustChangePasswordCb) {
        onMustChangePasswordCb();
      }
    } catch {}
  }
  return res;
}

export async function fetchAuthMe() {
  const res = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
  if (!res.ok) {
    setAuthState({ role: 'public', user: null, csrfToken: null, privacyContact: '' });
    return authState;
  }
  const data = await res.json();
  setAuthState({
    role: data.role || 'public',
    user: data.user || null,
    csrfToken: data.csrfToken || null,
    privacyContact: data.privacyContact || '',
  });
  return authState;
}

// ---------- Standalone Modal Shell (cleanly isolated from form-modal) ----------
function createDialogBackdrop(
  cardClass = 'auth-card',
  { allowBackdropClose = true, allowEsc = true, centered = true } = {}
) {
  const backdrop = document.createElement('div');
  backdrop.className = centered
    ? 'modal-backdrop auth-modal-backdrop auth-modal-centered'
    : 'modal-backdrop auth-modal-backdrop';
  backdrop.innerHTML = `<div class="${cardClass}" role="dialog" aria-modal="true"></div>`;
  document.body.appendChild(backdrop);

  const vv = centered ? window.visualViewport : null;
  let vvRaf = 0;
  function syncVisualViewport() {
    vvRaf = 0;
    if (!vv) return;
    if (vv.scale > 1.05) {
      backdrop.style.removeProperty('--vv-top');
      backdrop.style.removeProperty('--vv-bottom');
      return;
    }
    const layoutH = backdrop.clientHeight || window.innerHeight;
    const topInset = Math.max(0, Math.round(vv.offsetTop));
    const bottomInset = Math.max(0, Math.round(layoutH - (vv.offsetTop + vv.height)));
    if (layoutH - topInset - bottomInset < 120) {
      backdrop.style.removeProperty('--vv-top');
      backdrop.style.removeProperty('--vv-bottom');
      return;
    }
    backdrop.style.setProperty('--vv-top', `${topInset}px`);
    backdrop.style.setProperty('--vv-bottom', `${bottomInset}px`);
  }
  function scheduleVisualViewportSync() {
    if (!vv || vvRaf) return;
    vvRaf = requestAnimationFrame(syncVisualViewport);
  }
  if (vv) {
    syncVisualViewport();
    vv.addEventListener('resize', scheduleVisualViewportSync);
    vv.addEventListener('scroll', scheduleVisualViewportSync);
    window.addEventListener('resize', scheduleVisualViewportSync);
  }

  function close() {
    document.removeEventListener('keydown', onKey);
    if (vv) {
      vv.removeEventListener('resize', scheduleVisualViewportSync);
      vv.removeEventListener('scroll', scheduleVisualViewportSync);
      window.removeEventListener('resize', scheduleVisualViewportSync);
    }
    if (vvRaf) {
      cancelAnimationFrame(vvRaf);
      vvRaf = 0;
    }
    backdrop.remove();
  }
  function onKey(e) {
    if (e.key === 'Escape' && allowEsc) {
      e.preventDefault();
      close();
    }
  }
  document.addEventListener('keydown', onKey);
  if (allowBackdropClose) {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
  }
  return { backdrop, card: backdrop.firstElementChild, close };
}

// ---------- Sign In Modal ----------
export function openLoginModal({ onSuccess } = {}) {
  const { card, close } = createDialogBackdrop('form-card auth-card');
  card.innerHTML = `
    <div class="form-header">
      <h3>${esc(t('auth.sign_in_title'))}</h3>
      <button type="button" class="icon-btn-sm" data-close aria-label="${esc(t('common.close'))}">✕</button>
    </div>
    <form class="modal-form auth-form" id="login-form">
      <p class="auth-subtitle">${esc(t('auth.sign_in_subtitle'))}</p>
      <div class="form-group">
        <label for="login-username">${esc(t('auth.username'))}</label>
        <input id="login-username" name="username" type="text" autocomplete="username" required
               placeholder="${esc(t('auth.username_placeholder'))}">
      </div>
      <div class="form-group">
        <label for="login-password">${esc(t('auth.password'))}</label>
        <input id="login-password" name="password" type="password" autocomplete="current-password" required
               placeholder="${esc(t('auth.password_placeholder'))}">
      </div>
      <div class="form-error hidden" id="login-error"></div>
      <div class="form-footer">
        <button type="button" class="btn-sm" data-close>${esc(t('common.cancel'))}</button>
        <button type="submit" class="btn-sm btn-primary" id="login-submit">${esc(t('auth.sign_in_submit'))}</button>
      </div>
    </form>
  `;

  card.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  const form = card.querySelector('#login-form');
  const errEl = card.querySelector('#login-error');
  const submitBtn = card.querySelector('#login-submit');
  const userInput = card.querySelector('#login-username');
  setTimeout(() => userInput?.focus({ preventScroll: true }), 20);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.classList.add('hidden');
    submitBtn.disabled = true;
    submitBtn.textContent = t('auth.signing_in');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.username.value.trim(),
          password: form.password.value,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        errEl.textContent = data.error || 'Sign in failed';
        errEl.classList.remove('hidden');
        submitBtn.disabled = false;
        submitBtn.textContent = t('auth.sign_in_submit');
        return;
      }
      setAuthState({
        role: data.user.role,
        user: data.user,
        csrfToken: data.csrfToken,
      });
      close();
      showToastCb(t('auth.signed_in_toast', { name: data.user.display_name || data.user.username }));
      if (onSuccess) await onSuccess(data.user);
    } catch (err) {
      errEl.textContent = err.message || 'Network error';
      errEl.classList.remove('hidden');
      submitBtn.disabled = false;
      submitBtn.textContent = t('auth.sign_in_submit');
    }
  });
}

// ---------- Change Password Modal ----------
let changePasswordModalOpen = false;

export function openChangePasswordModal({ forced = false, onSuccess, onLogout } = {}) {
  if (changePasswordModalOpen) return;
  changePasswordModalOpen = true;
  const { card, close: rawClose } = createDialogBackdrop('form-card auth-card', {
    allowBackdropClose: !forced,
    allowEsc: !forced,
  });
  const close = () => {
    changePasswordModalOpen = false;
    rawClose();
  };
  card.innerHTML = `
    <div class="form-header">
      <h3>${esc(t('auth.change_password_title'))}</h3>
      ${forced ? '' : `<button type="button" class="icon-btn-sm" data-close aria-label="${esc(t('common.close'))}">✕</button>`}
    </div>
    <form class="modal-form auth-form" id="chpw-form">
      ${forced ? `<div class="auth-notice-box">${esc(t('auth.must_change_notice'))}</div>` : ''}
      <div class="form-group">
        <label for="chpw-current">${esc(t('auth.current_password'))}</label>
        <input id="chpw-current" name="currentPassword" type="password" autocomplete="current-password" required>
      </div>
      <div class="form-group">
        <label for="chpw-new">${esc(t('auth.new_password'))}</label>
        <input id="chpw-new" name="newPassword" type="password" autocomplete="new-password" minlength="12" maxlength="128" required>
        <span class="field-hint">${esc(t('auth.password_hint'))}</span>
      </div>
      <div class="form-group">
        <label for="chpw-confirm">${esc(t('auth.confirm_password'))}</label>
        <input id="chpw-confirm" name="confirmPassword" type="password" autocomplete="new-password" minlength="12" maxlength="128" required>
      </div>
      <label class="check-row" style="margin-top:2px">
        <input type="checkbox" name="revoke_tokens" id="chpw-revoke-tokens">
        <span>${esc(t('auth.revoke_tokens_label'))}</span>
      </label>
      <div class="form-error hidden" id="chpw-error"></div>
      <div class="form-footer${forced ? ' form-footer-split' : ''}">
        ${forced
          ? `<button type="button" class="btn-sm btn-danger-outline" id="chpw-logout">${esc(t('auth.sign_out'))}</button>`
          : `<button type="button" class="btn-sm" data-close>${esc(t('common.cancel'))}</button>`}
        <button type="submit" class="btn-sm btn-primary" id="chpw-submit">${esc(t('common.save'))}</button>
      </div>
    </form>
  `;

  card.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  const logoutBtn = card.querySelector('#chpw-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      close();
      if (onLogout) await onLogout();
    });
  }

  const form = card.querySelector('#chpw-form');
  const errEl = card.querySelector('#chpw-error');
  const submitBtn = card.querySelector('#chpw-submit');
  setTimeout(() => card.querySelector('#chpw-current')?.focus({ preventScroll: true }), 20);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.classList.add('hidden');
    const cur = form.currentPassword.value;
    const nw = form.newPassword.value;
    const cf = form.confirmPassword.value;
    if (nw.length < 12) {
      errEl.textContent = t('auth.password_too_short');
      errEl.classList.remove('hidden');
      return;
    }
    if (nw !== cf) {
      errEl.textContent = t('auth.passwords_mismatch');
      errEl.classList.remove('hidden');
      return;
    }
    submitBtn.disabled = true;
    try {
      const revokeTokens = Boolean(form.revoke_tokens?.checked);
      const res = await apiFetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: cur, newPassword: nw, revoke_tokens: revokeTokens }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        errEl.textContent = data.error || 'Failed to change password';
        errEl.classList.remove('hidden');
        submitBtn.disabled = false;
        return;
      }
      setAuthState({
        role: data.user.role,
        user: data.user,
        csrfToken: data.csrfToken || authState.csrfToken,
      });
      close();
      showToastCb(t('auth.password_changed_toast'));
      if (onSuccess) await onSuccess(data.user);
    } catch (err) {
      errEl.textContent = err.message || 'Network error';
      errEl.classList.remove('hidden');
      submitBtn.disabled = false;
    }
  });
}

// ---------- Dutch AVG / GDPR Privacy Notice Modal ----------
export function openPrivacyModal({ privacyContact } = {}) {
  const { card, close } = createDialogBackdrop('form-card privacy-modal-card');
  const contactText = (privacyContact || authState.privacyContact || '').trim() || t('privacy.contact_default');
  card.innerHTML = `
    <div class="form-header">
      <h3>${esc(t('privacy.modal_title'))}</h3>
      <button type="button" class="icon-btn-sm" data-close aria-label="${esc(t('common.close'))}">✕</button>
    </div>
    <div class="modal-form privacy-modal-body">
      <div class="privacy-pill-banner">🛡 ${esc(t('privacy.badge'))}</div>
      <p class="privacy-intro">${esc(t('privacy.intro'))}</p>
      <div class="privacy-rule-list">
        <div class="privacy-rule">
          <h4>${esc(t('privacy.rule_living_title'))}</h4>
          <p>${esc(t('privacy.rule_living_body'))}</p>
        </div>
        <div class="privacy-rule">
          <h4>${esc(t('privacy.rule_media_title'))}</h4>
          <p>${esc(t('privacy.rule_media_body'))}</p>
        </div>
        <div class="privacy-rule">
          <h4>${esc(t('privacy.rule_marriages_title'))}</h4>
          <p>${esc(t('privacy.rule_marriages_body'))}</p>
        </div>
      </div>
      <div class="privacy-contact-box">
        <div class="privacy-contact-title">${esc(t('privacy.contact_heading'))}</div>
        <p>${esc(contactText)}</p>
      </div>
      <div class="form-footer">
        <button type="button" class="btn-sm btn-primary" data-close>${esc(t('privacy.close_btn'))}</button>
      </div>
    </div>
  `;
  card.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
}

// ---------- Admin Modal (Users, Public & Privacy, API Tokens, Audit Log) ----------
export function openAdminModal({ graph, onSettingsSaved } = {}) {
  const { card, close } = createDialogBackdrop('form-card admin-modal-card', { centered: false });
  let activeTab = 'users';
  let usersCache = [];
  let settingsCache = null;

  card.innerHTML = `
    <div class="form-header">
      <h3>${esc(t('admin.modal_title'))}</h3>
      <button type="button" class="icon-btn-sm" data-close aria-label="${esc(t('common.close'))}">✕</button>
    </div>
    <div class="admin-tabs" role="tablist">
      <button type="button" class="admin-tab active" data-tab="users">${esc(t('admin.tab_users'))}</button>
      <button type="button" class="admin-tab" data-tab="privacy">${esc(t('admin.tab_privacy'))}</button>
      <button type="button" class="admin-tab" data-tab="tokens">${esc(t('admin.tab_tokens'))}</button>
      <button type="button" class="admin-tab" data-tab="audit">${esc(t('admin.tab_audit'))}</button>
    </div>
    <div class="admin-body" id="admin-tab-body">
      <div class="empty-state">${esc(t('app.loading'))}</div>
    </div>
  `;

  card.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  const bodyEl = card.querySelector('#admin-tab-body');

  card.querySelectorAll('.admin-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      card.querySelectorAll('.admin-tab').forEach(b => b.classList.toggle('active', b === btn));
      renderActiveTab();
    });
  });

  function renderActiveTab() {
    if (activeTab === 'users') return renderUsersTab();
    if (activeTab === 'privacy') return renderPrivacyTab();
    if (activeTab === 'tokens') return renderTokensTab();
    if (activeTab === 'audit') return renderAuditTab();
  }

  // ---- Tab 1: Users ----
  async function renderUsersTab() {
    bodyEl.innerHTML = `<div class="empty-state">${esc(t('app.loading'))}</div>`;
    const res = await apiFetch('/api/admin/users');
    if (!res.ok) {
      bodyEl.innerHTML = `<div class="form-error">Failed to load users (${res.status})</div>`;
      return;
    }
    const { users } = await res.json();
    usersCache = users;
    const myId = authState.user?.id;

    bodyEl.innerHTML = `
      <div class="admin-section">
        <h4 class="admin-section-title">${esc(t('admin.new_user_heading'))}</h4>
        <form id="admin-create-user-form" class="admin-create-grid">
          <div class="form-group">
            <label>${esc(t('auth.username'))}</label>
            <input name="username" required pattern="[a-z0-9._-]{3,32}" placeholder="${esc(t('auth.username_placeholder'))}">
          </div>
          <div class="form-group">
            <label>${esc(t('admin.display_name'))}</label>
            <input name="display_name" placeholder="${esc(t('admin.display_name_placeholder'))}">
          </div>
          <div class="form-group">
            <label>${esc(t('admin.role'))}</label>
            <select name="role">
              <option value="reader">${esc(t('admin.role_reader_desc'))}</option>
              <option value="admin">${esc(t('admin.role_admin_desc'))}</option>
            </select>
          </div>
          <div class="form-group">
            <label>${esc(t('auth.password'))}</label>
            <div class="pw-gen-row">
              <input name="password" id="new-user-pw" type="text" required minlength="12" maxlength="128" autocomplete="off" placeholder="${esc(t('auth.password_hint'))}">
              <button type="button" class="btn-xs" id="btn-gen-pw">${esc(t('auth.generate_password'))}</button>
              <button type="button" class="btn-xs" id="btn-copy-pw">${esc(t('auth.copy'))}</button>
            </div>
          </div>
          <label class="checkbox-row admin-full-span">
            <input type="checkbox" name="must_change_password" checked>
            <span>${esc(t('admin.must_change_label'))}</span>
          </label>
          <div class="form-error hidden admin-full-span" id="create-user-error"></div>
          <div class="admin-full-span">
            <button type="submit" class="btn-sm btn-primary">${esc(t('admin.create_user_btn'))}</button>
          </div>
        </form>
      </div>

      <div class="admin-section">
        <h4 class="admin-section-title">${esc(t('admin.users_heading'))} (${users.length})</h4>
        <div class="admin-user-list">
          ${users.map(u => {
            const isLocked = Boolean(u.locked_until && u.locked_until > new Date().toISOString().replace('T', ' ').slice(0, 19));
            return `
              <div class="admin-user-row" data-uid="${u.id}">
                <div class="admin-user-main">
                  <div class="admin-user-head">
                    <strong>${esc(u.display_name || u.username)}</strong>
                    <span class="admin-username">@${esc(u.username)}</span>
                    <span class="role-pill role-${esc(u.role)}">${esc(u.role === 'admin' ? t('auth.role_admin') : t('auth.role_reader'))}</span>
                    ${u.is_active
                      ? `<span class="status-pill status-ok">${esc(t('admin.active'))}</span>`
                      : `<span class="status-pill status-off">${esc(t('admin.disabled'))}</span>`}
                    ${u.must_change_password ? `<span class="status-pill status-warn">${esc(t('admin.must_change_badge'))}</span>` : ''}
                    ${isLocked ? `<span class="status-pill status-err">${esc(t('admin.locked'))}</span>` : ''}
                  </div>
                  <div class="admin-user-meta">
                    <span>${esc(t('admin.sessions_count', { n: u.active_sessions }))}</span>
                    <span>·</span>
                    <span>${esc(u.last_login_at ? t('admin.last_login', { ts: u.last_login_at }) : t('admin.never_logged_in'))}</span>
                  </div>
                </div>
                <div class="admin-user-actions">
                  <button type="button" class="btn-xs" data-uact="reset" data-uid="${u.id}" data-uname="${esc(u.username)}">${esc(t('admin.action_reset_pw'))}</button>
                  <button type="button" class="btn-xs" data-uact="role" data-uid="${u.id}" data-uname="${esc(u.username)}" data-next-role="${u.role === 'admin' ? 'reader' : 'admin'}">${esc(u.role === 'admin' ? t('admin.action_make_reader') : t('admin.action_make_admin'))}</button>
                  <button type="button" class="btn-xs" data-uact="toggle-active" data-uid="${u.id}" data-uname="${esc(u.username)}" data-next-active="${u.is_active ? '0' : '1'}">${esc(u.is_active ? t('admin.action_disable') : t('admin.action_enable'))}</button>
                  <button type="button" class="btn-xs" data-uact="revoke" data-uid="${u.id}" data-uname="${esc(u.username)}">${esc(t('admin.action_revoke_sessions'))}</button>
                  ${u.id !== myId ? `<button type="button" class="btn-xs btn-danger-outline" data-uact="delete" data-uid="${u.id}" data-uname="${esc(u.username)}">${esc(t('admin.action_delete'))}</button>` : ''}
                </div>
                <div class="admin-inline-reset hidden" id="reset-box-${u.id}"></div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    const pwInput = bodyEl.querySelector('#new-user-pw');
    bodyEl.querySelector('#btn-gen-pw').addEventListener('click', () => {
      pwInput.value = generateClientPassword(18);
    });
    bodyEl.querySelector('#btn-copy-pw').addEventListener('click', (e) => {
      if (pwInput.value) copyToClipboard(pwInput.value, e.currentTarget);
    });

    const createForm = bodyEl.querySelector('#admin-create-user-form');
    const createErr = bodyEl.querySelector('#create-user-error');
    createForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      createErr.classList.add('hidden');
      const resCreate = await apiFetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: createForm.username.value.trim().toLowerCase(),
          display_name: createForm.display_name.value.trim(),
          role: createForm.role.value,
          password: createForm.password.value,
          must_change_password: createForm.must_change_password.checked,
        }),
      });
      const data = await resCreate.json().catch(() => ({}));
      if (!resCreate.ok) {
        createErr.textContent = data.error || 'Failed to create user';
        createErr.classList.remove('hidden');
        return;
      }
      showToastCb(t('admin.user_created_toast', { username: data.user.username }));
      renderUsersTab();
    });

    bodyEl.querySelectorAll('[data-uact]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const act = btn.dataset.uact;
        const uid = Number(btn.dataset.uid);
        const uname = btn.dataset.uname;
        if (act === 'reset') {
          const box = bodyEl.querySelector(`#reset-box-${uid}`);
          if (!box.classList.contains('hidden')) {
            box.classList.add('hidden');
            box.innerHTML = '';
            return;
          }
          const gen = generateClientPassword(18);
          box.classList.remove('hidden');
          box.innerHTML = `
            <div class="pw-gen-row">
              <input type="text" class="reset-pw-input" value="${esc(gen)}" minlength="12" maxlength="128" autocomplete="off">
              <button type="button" class="btn-xs" data-rgen>${esc(t('auth.generate_password'))}</button>
              <button type="button" class="btn-xs" data-rcopy>${esc(t('auth.copy'))}</button>
              <label class="checkbox-inline"><input type="checkbox" class="reset-must" checked> ${esc(t('admin.must_change_badge'))}</label>
              <button type="button" class="btn-xs btn-primary" data-rsave>${esc(t('common.save'))}</button>
            </div>
            <div class="form-error hidden" data-rerr></div>
          `;
          const inp = box.querySelector('.reset-pw-input');
          box.querySelector('[data-rgen]').addEventListener('click', () => { inp.value = generateClientPassword(18); });
          box.querySelector('[data-rcopy]').addEventListener('click', (e) => copyToClipboard(inp.value, e.currentTarget));
          box.querySelector('[data-rsave]').addEventListener('click', async () => {
            const rerr = box.querySelector('[data-rerr]');
            rerr.classList.add('hidden');
            const r = await apiFetch(`/api/admin/users/${uid}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                reset_password: inp.value,
                must_change_password: box.querySelector('.reset-must').checked,
              }),
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) {
              rerr.textContent = d.error || 'Failed to reset password';
              rerr.classList.remove('hidden');
              return;
            }
            showToastCb(t('admin.reset_pw_done', { username: uname }));
            renderUsersTab();
          });
          return;
        }
        if (act === 'role') {
          const r = await apiFetch(`/api/admin/users/${uid}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: btn.dataset.nextRole }),
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) { showToastCb(d.error || 'Error'); return; }
          showToastCb(t('admin.user_updated_toast', { username: uname }));
          renderUsersTab();
          return;
        }
        if (act === 'toggle-active') {
          const nextActive = btn.dataset.nextActive === '1';
          const r = await apiFetch(`/api/admin/users/${uid}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_active: nextActive, unlock: nextActive }),
          });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) { showToastCb(d.error || 'Error'); return; }
          showToastCb(t('admin.user_updated_toast', { username: uname }));
          renderUsersTab();
          return;
        }
        if (act === 'revoke') {
          if (!confirm(t('admin.confirm_revoke_sessions', { username: uname }))) return;
          const r = await apiFetch(`/api/admin/users/${uid}/revoke-sessions`, { method: 'POST' });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) { showToastCb(d.error || 'Error'); return; }
          showToastCb(t('admin.sessions_revoked_toast', { n: d.revoked ?? 0 }));
          renderUsersTab();
          return;
        }
        if (act === 'delete') {
          if (!confirm(t('admin.confirm_delete_user', { username: uname }))) return;
          const r = await apiFetch(`/api/admin/users/${uid}`, { method: 'DELETE' });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) { showToastCb(d.error || 'Error'); return; }
          showToastCb(t('admin.user_deleted_toast', { username: uname }));
          renderUsersTab();
        }
      });
    });
  }

  // ---- Tab 2: Public & Privacy ----
  async function renderPrivacyTab() {
    bodyEl.innerHTML = `<div class="empty-state">${esc(t('app.loading'))}</div>`;
    const res = await apiFetch('/api/admin/settings');
    if (!res.ok) {
      bodyEl.innerHTML = `<div class="form-error">Failed to load settings (${res.status})</div>`;
      return;
    }
    settingsCache = await res.json();
    const s = settingsCache.privacy_summary;
    const deceasedPersons = graph ? (Array.isArray(graph.persons) ? graph.persons : [...graph.personById.values()]).filter(p => !p.is_living) : [];
    let selectedPublicRoot = settingsCache.public_root_person_id || '';
    let featuredIds = [...(settingsCache.public_featured_roots || [])];

    function personLabelById(id) {
      const p = graph?.personById?.get(Number(id));
      if (!p) return `#${id}`;
      const yrs = p.birth_year || p.death_year ? ` (${p.birth_year || '?'}–${p.death_year || '?'})` : '';
      return `${p.display_name}${yrs}`;
    }

    bodyEl.innerHTML = `
      <div class="admin-section">
        <h4 class="admin-section-title">${esc(t('admin.privacy_summary_heading'))}</h4>
        <div class="privacy-stats-grid">
          <div class="privacy-stat-card">
            <div class="privacy-stat-label">${esc(t('admin.stat_persons'))}</div>
            <div class="privacy-stat-val">${esc(formatNumber(s.persons_public))} / ${esc(formatNumber(s.persons_total))}</div>
            <div class="privacy-stat-sub">${esc(t('admin.stat_public_hidden', { pub: formatNumber(s.persons_public), hid: formatNumber(s.persons_hidden) }))}</div>
          </div>
          <div class="privacy-stat-card">
            <div class="privacy-stat-label">${esc(t('admin.stat_media'))}</div>
            <div class="privacy-stat-val">${esc(formatNumber(s.media_public))} / ${esc(formatNumber(s.media_total))}</div>
            <div class="privacy-stat-sub">${esc(t('admin.stat_public_hidden', { pub: formatNumber(s.media_public), hid: formatNumber(s.media_hidden) }))}</div>
          </div>
          <div class="privacy-stat-card">
            <div class="privacy-stat-label">${esc(t('admin.stat_evidence'))}</div>
            <div class="privacy-stat-val">${esc(formatNumber(s.evidence_public))} / ${esc(formatNumber(s.evidence_total))}</div>
            <div class="privacy-stat-sub">${esc(t('admin.stat_public_hidden', { pub: formatNumber(s.evidence_public), hid: formatNumber(s.evidence_hidden) }))}</div>
          </div>
          <div class="privacy-stat-card">
            <div class="privacy-stat-label">${esc(t('admin.stat_remarks'))}</div>
            <div class="privacy-stat-val">${esc(formatNumber(s.remarks_public))} / ${esc(formatNumber(s.remarks_total))}</div>
            <div class="privacy-stat-sub">${esc(t('admin.stat_public_hidden', { pub: formatNumber(s.remarks_public), hid: formatNumber(s.remarks_hidden) }))}</div>
          </div>
        </div>
      </div>

      <form id="admin-privacy-form" class="admin-section">
        <div class="form-group">
          <label for="adm-public-root-search">${esc(t('admin.public_root_label'))}</label>
          <div class="admin-picked-pill" id="adm-public-root-current">${selectedPublicRoot ? esc(`#${selectedPublicRoot} · ${personLabelById(selectedPublicRoot)}`) : '—'}</div>
          <input type="search" id="adm-public-root-search" placeholder="${esc(t('admin.featured_add_placeholder'))}" autocomplete="off">
          <div class="admin-search-list hidden" id="adm-public-root-results"></div>
          <span class="field-hint">${esc(t('admin.public_root_hint'))}</span>
        </div>

        <div class="form-group">
          <label>${esc(t('admin.featured_roots_label'))}</label>
          <div class="tag-pills" id="adm-featured-pills"></div>
          <input type="search" id="adm-featured-search" placeholder="${esc(t('admin.featured_add_placeholder'))}" autocomplete="off">
          <div class="admin-search-list hidden" id="adm-featured-results"></div>
          <span class="field-hint">${esc(t('admin.featured_roots_hint'))}</span>
        </div>

        <div class="form-group">
          <label for="adm-privacy-contact">${esc(t('admin.privacy_contact_label'))}</label>
          <textarea id="adm-privacy-contact" rows="2" maxlength="1000" placeholder="${esc(t('admin.privacy_contact_placeholder'))}">${esc(settingsCache.privacy_contact_text || '')}</textarea>
        </div>

        <div class="form-error hidden" id="adm-privacy-error"></div>
        <div class="form-footer">
          <button type="submit" class="btn-sm btn-primary">${esc(t('admin.save_settings_btn'))}</button>
        </div>
      </form>
    `;

    function searchDeceased(query) {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      return deceasedPersons
        .filter(p => (p.display_name || '').toLowerCase().includes(q) || String(p.id) === q)
        .slice(0, 12);
    }

    function renderFeaturedPills() {
      const wrap = bodyEl.querySelector('#adm-featured-pills');
      if (!featuredIds.length) {
        wrap.innerHTML = '<span class="rel-hint">—</span>';
        return;
      }
      wrap.innerHTML = featuredIds.map(id => `
        <span class="tag-pill">
          #${esc(id)} ${esc(personLabelById(id))}
          <button type="button" class="tag-pill-x" data-rem-feat="${id}" title="${esc(t('common.remove'))}">×</button>
        </span>
      `).join('');
      wrap.querySelectorAll('[data-rem-feat]').forEach(btn => {
        btn.addEventListener('click', () => {
          const rid = Number(btn.dataset.remFeat);
          featuredIds = featuredIds.filter(x => x !== rid);
          renderFeaturedPills();
        });
      });
    }
    renderFeaturedPills();

    const rootSearch = bodyEl.querySelector('#adm-public-root-search');
    const rootRes = bodyEl.querySelector('#adm-public-root-results');
    const rootCur = bodyEl.querySelector('#adm-public-root-current');
    rootSearch.addEventListener('input', () => {
      const matches = searchDeceased(rootSearch.value);
      if (!matches.length) { rootRes.classList.add('hidden'); rootRes.innerHTML = ''; return; }
      rootRes.classList.remove('hidden');
      rootRes.innerHTML = matches.map(p => `
        <button type="button" class="admin-search-item" data-pick-root="${p.id}">
          #${p.id} · ${esc(p.display_name)} ${p.birth_year || p.death_year ? `(${p.birth_year || '?'}–${p.death_year || '?'})` : ''}
        </button>
      `).join('');
      rootRes.querySelectorAll('[data-pick-root]').forEach(b => {
        b.addEventListener('click', () => {
          selectedPublicRoot = Number(b.dataset.pickRoot);
          rootCur.textContent = `#${selectedPublicRoot} · ${personLabelById(selectedPublicRoot)}`;
          rootSearch.value = '';
          rootRes.classList.add('hidden');
        });
      });
    });

    const featSearch = bodyEl.querySelector('#adm-featured-search');
    const featRes = bodyEl.querySelector('#adm-featured-results');
    featSearch.addEventListener('input', () => {
      const matches = searchDeceased(featSearch.value).filter(p => !featuredIds.includes(p.id));
      if (!matches.length) { featRes.classList.add('hidden'); featRes.innerHTML = ''; return; }
      featRes.classList.remove('hidden');
      featRes.innerHTML = matches.map(p => `
        <button type="button" class="admin-search-item" data-add-feat="${p.id}">
          + #${p.id} · ${esc(p.display_name)} ${p.birth_year || p.death_year ? `(${p.birth_year || '?'}–${p.death_year || '?'})` : ''}
        </button>
      `).join('');
      featRes.querySelectorAll('[data-add-feat]').forEach(b => {
        b.addEventListener('click', () => {
          const aid = Number(b.dataset.addFeat);
          if (!featuredIds.includes(aid)) featuredIds.push(aid);
          renderFeaturedPills();
          featSearch.value = '';
          featRes.classList.add('hidden');
        });
      });
    });

    const form = bodyEl.querySelector('#admin-privacy-form');
    const errEl = bodyEl.querySelector('#adm-privacy-error');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.classList.add('hidden');
      const contact = bodyEl.querySelector('#adm-privacy-contact').value.trim();
      const r = await apiFetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          public_root_person_id: selectedPublicRoot || null,
          public_featured_roots: featuredIds,
          privacy_contact_text: contact,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        errEl.textContent = d.error || 'Failed to save settings';
        errEl.classList.remove('hidden');
        return;
      }
      authState.privacyContact = d.privacy_contact_text || '';
      showToastCb(t('admin.settings_saved_toast'));
      if (onSettingsSaved) await onSettingsSaved(d);
      renderPrivacyTab();
    });
  }

  // ---- Tab 3: API Tokens ----
  async function renderTokensTab(newTokenValue = null) {
    bodyEl.innerHTML = `<div class="empty-state">${esc(t('app.loading'))}</div>`;
    const [tokRes, usrRes] = await Promise.all([
      apiFetch('/api/admin/tokens'),
      usersCache.length ? Promise.resolve(null) : apiFetch('/api/admin/users'),
    ]);
    if (!tokRes.ok) {
      bodyEl.innerHTML = `<div class="form-error">Failed to load tokens (${tokRes.status})</div>`;
      return;
    }
    const { tokens } = await tokRes.json();
    if (usrRes && usrRes.ok) {
      usersCache = (await usrRes.json()).users;
    }

    bodyEl.innerHTML = `
      ${newTokenValue ? `
        <div class="token-once-banner">
          <div class="token-once-label">${esc(t('admin.token_once_warning'))}</div>
          <div class="pw-gen-row">
            <input type="text" readonly value="${esc(newTokenValue)}" id="newly-created-token">
            <button type="button" class="btn-xs btn-primary" id="btn-copy-new-tok">${esc(t('auth.copy'))}</button>
          </div>
        </div>
      ` : ''}

      <div class="admin-section">
        <h4 class="admin-section-title">${esc(t('admin.tokens_create_heading'))}</h4>
        <form id="admin-create-token-form" class="admin-create-grid">
          <div class="form-group">
            <label>${esc(t('admin.token_user'))}</label>
            <select name="user_id">
              ${usersCache.map(u => `<option value="${u.id}" ${u.id === authState.user?.id ? 'selected' : ''}>${esc(u.username)} (${esc(u.role)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>${esc(t('admin.token_label'))}</label>
            <input name="label" required placeholder="${esc(t('admin.token_label_placeholder'))}">
          </div>
          <div class="form-group">
            <label>${esc(t('admin.token_expires_label'))}</label>
            <select name="expires_in_days" id="admin-token-expiry">
              <option value="30">${esc(t('admin.token_exp_30d'))}</option>
              <option value="90" selected>${esc(t('admin.token_exp_90d'))}</option>
              <option value="365">${esc(t('admin.token_exp_365d'))}</option>
              <option value="never">${esc(t('admin.token_exp_never'))}</option>
            </select>
          </div>
          <div class="form-group admin-btn-align">
            <button type="submit" class="btn-sm btn-primary">${esc(t('admin.token_create_btn'))}</button>
          </div>
          <div class="form-error hidden admin-full-span" id="create-token-error"></div>
        </form>
      </div>

      <div class="admin-section">
        <h4 class="admin-section-title">${esc(t('admin.tokens_heading'))} (${tokens.length})</h4>
        <div class="admin-user-list">
          ${tokens.length ? tokens.map(tk => `
            <div class="admin-user-row">
              <div class="admin-user-main">
                <div class="admin-user-head">
                  <strong>${esc(tk.label)}</strong>
                  <code class="token-prefix">${esc(tk.token_prefix)}…</code>
                  <span class="admin-username">@${esc(tk.username)}</span>
                  <span class="status-pill ${tk.revoked_at ? 'status-off' : 'status-ok'}">${esc(tk.revoked_at ? t('admin.token_revoked') : t('admin.token_active'))}</span>
                </div>
                <div class="admin-user-meta">
                  <span>Created: ${esc(tk.created_at)}</span>
                  ${tk.last_used_at ? `<span>· Used: ${esc(tk.last_used_at)}</span>` : ''}
                  ${tk.expires_at ? `<span>· Exp: ${esc(tk.expires_at)}</span>` : ''}
                </div>
              </div>
              <div class="admin-user-actions">
                ${!tk.revoked_at ? `<button type="button" class="btn-xs btn-danger-outline" data-rev-tok="${tk.id}" data-tlabel="${esc(tk.label)}" data-tpref="${esc(tk.token_prefix)}">${esc(t('admin.token_revoke_btn'))}</button>` : ''}
              </div>
            </div>
          `).join('') : `<div class="empty-state">—</div>`}
        </div>
      </div>
    `;

    const copyNewBtn = bodyEl.querySelector('#btn-copy-new-tok');
    if (copyNewBtn) {
      copyNewBtn.addEventListener('click', () => copyToClipboard(newTokenValue, copyNewBtn));
    }

    const form = bodyEl.querySelector('#admin-create-token-form');
    const errEl = bodyEl.querySelector('#create-token-error');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.classList.add('hidden');
      const r = await apiFetch('/api/admin/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: Number(form.user_id.value),
          label: form.label.value.trim(),
          expires_in_days: form.expires_in_days.value === 'never' ? null : Number(form.expires_in_days.value),
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        errEl.textContent = d.error || 'Failed to create token';
        errEl.classList.remove('hidden');
        return;
      }
      renderTokensTab(d.token);
    });

    bodyEl.querySelectorAll('[data-rev-tok]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm(t('admin.token_confirm_revoke', { label: btn.dataset.tlabel, prefix: btn.dataset.tpref }))) return;
        const r = await apiFetch(`/api/admin/tokens/${btn.dataset.revTok}`, { method: 'DELETE' });
        if (r.ok) {
          showToastCb(t('admin.token_revoked_toast'));
          renderTokensTab();
        }
      });
    });
  }

  // ---- Tab 4: Audit Log ----
  async function renderAuditTab() {
    bodyEl.innerHTML = `<div class="empty-state">${esc(t('app.loading'))}</div>`;
    const res = await apiFetch('/api/admin/audit?limit=100');
    if (!res.ok) {
      bodyEl.innerHTML = `<div class="form-error">Failed to load audit log (${res.status})</div>`;
      return;
    }
    const { entries } = await res.json();
    bodyEl.innerHTML = `
      <div class="admin-section">
        <div class="admin-section-head">
          <h4 class="admin-section-title">${esc(t('admin.audit_heading'))}</h4>
          <button type="button" class="btn-xs" id="btn-audit-refresh">${esc(t('admin.audit_refresh'))}</button>
        </div>
        ${entries.length ? `
          <div class="audit-table-wrap">
            <table class="audit-table">
              <thead>
                <tr>
                  <th>${esc(t('admin.audit_col_time'))}</th>
                  <th>${esc(t('admin.audit_col_actor'))}</th>
                  <th>${esc(t('admin.audit_col_action'))}</th>
                  <th>${esc(t('admin.audit_col_target'))}</th>
                  <th>${esc(t('admin.audit_col_ip'))}</th>
                </tr>
              </thead>
              <tbody>
                ${entries.map(e => `
                  <tr>
                    <td class="audit-ts">${esc(e.timestamp)}</td>
                    <td>${esc(e.actor_username || '—')}</td>
                    <td><span class="audit-action audit-${esc(e.action)}">${esc(e.action)}</span></td>
                    <td>${esc(e.target || '—')}</td>
                    <td class="audit-ip">${esc(e.ip_address || '—')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="empty-state">${esc(t('admin.audit_empty'))}</div>`}
      </div>
    `;
    bodyEl.querySelector('#btn-audit-refresh')?.addEventListener('click', renderAuditTab);
  }

  renderActiveTab();
}
