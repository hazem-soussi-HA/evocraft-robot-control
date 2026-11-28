(() => {
  'use strict';

  // ============================================================
  // EvoControl — Protected Demo
  // Lead Developer: Hazem Soussi
  // © 2026 Hazem Soussi. All rights reserved.
  // ============================================================

  const ALLOWED_PASSKEY_HASHES = new Set([
    '23cb613b0cdbef908755a098a46d0b3c50cddf2e5252c254f36821f4785d4143', // owner/dev key
  ]);
  // Open-source notification via ntfy.sh. Change topic to a private one and subscribe at https://ntfy.sh/<topic>
  const NOTIFY_URL = 'https://ntfy.sh/hazem-evocraft-access-2026';
  const SESSION_KEY = 'evocontrol_session';
  const SESSION_TTL_MS = 1000 * 60 * 45; // 45 min
  const ALLOWED_COMMANDS = new Set(['forward', 'backward', 'left', 'right', 'stop', 'scan', 'light', 'beep', 'home', 'status']);
  const COMMAND_RATE_LIMIT_MS = 350;

  const $ = (id) => document.getElementById(id);
  const gate = $('gate');
  const appShell = $('app-shell');
  const requestForm = $('request-form');
  const requestStatus = $('request-status');
  const requestSubmit = $('request-submit');
  const passkeyForm = $('passkey-form');
  const passkeyInput = $('passkey-input');
  const passkeyStatus = $('passkey-status');
  const lockBtn = $('lock-btn');
  const connectBtn = $('connect-btn');
  const disconnectBtn = $('disconnect-btn');
  const deviceSelect = $('device-select');
  const authPin = $('auth-pin');
  const consoleEl = $('console');
  const commandInput = $('command-input');
  const sendCmd = $('send-cmd');
  const connectionLabel = $('connection-label');
  const connBadge = $('conn-badge');
  const robotName = $('robot-name');
  const robotState = $('robot-state');
  const robotGlow = $('robot-glow');
  const telBattery = $('tel-battery');
  const telSignal = $('tel-signal');
  const telSpeed = $('tel-speed');
  const telMode = $('tel-mode');
  const statusSignal = $('status-signal');
  const statusBattery = $('status-battery');
  const clockEl = $('clock');

  const PASSKEY_MAX_ATTEMPTS = 5;
  const PASSKEY_LOCKOUT_MS = 60 * 1000;
  const ATTEMPT_KEY = 'evocontrol_attempts';

  const state = {
    unlocked: false,
    connected: false,
    connecting: false,
    device: 'EVO-01',
    battery: 84,
    signal: 0,
    speed: 0,
    mode: 'IDLE',
    light: false,
    lastCommandAt: 0,
    sessionToken: null,
    telemetryTimer: null,
    failedPasskeyAttempts: 0,
    passkeyLockoutUntil: 0,
  };

  // ---------- Utilities ----------
  async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  async function notifyOwner(title, message) {
    if (!NOTIFY_URL) return;
    try {
      await fetch(NOTIFY_URL, {
        method: 'POST',
        headers: { 'Title': title, 'Priority': 'default', 'Tags': 'robot,key' },
        body: message,
      });
    } catch {}
  }

  function nowTime() {
    const d = new Date();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function log(msg, type = 'info') {
    const line = document.createElement('div');
    line.className = `log-line log-${type}`;
    const t = document.createElement('span');
    t.className = 'log-time';
    t.textContent = `[${nowTime()}]`;
    line.appendChild(t);
    line.appendChild(document.createTextNode(msg));
    consoleEl.appendChild(line);
    consoleEl.scrollTop = consoleEl.scrollHeight;
  }

  function setChecks(map) {
    document.querySelectorAll('.check[data-check]').forEach(el => {
      const key = el.getAttribute('data-check');
      el.classList.toggle('ok', !!map[key]);
    });
  }

  function updateUI() {
    connectionLabel.textContent = state.connected ? `Connected to ${state.device}` : (state.connecting ? 'Connecting...' : 'Disconnected');
    connBadge.textContent = state.connected ? 'ONLINE' : (state.connecting ? 'PAIRING' : 'OFFLINE');
    connBadge.className = 'conn-badge ' + (state.connected ? 'connected' : 'disconnected');
    robotName.textContent = state.device;
    robotState.textContent = state.connected
      ? (state.mode === 'IDLE' ? 'Ready for command' : `Executing: ${state.mode}`)
      : (state.connecting ? 'Secure pairing in progress...' : 'Awaiting secure Bluetooth pairing');
    robotGlow.classList.toggle('active', state.connected);
    telBattery.textContent = `${state.battery}%`;
    telSignal.textContent = state.connected ? `${state.signal}%` : '—';
    telSpeed.textContent = `${state.speed} cm/s`;
    telMode.textContent = state.mode;
    statusBattery.textContent = `${state.battery}%`;
    statusSignal.textContent = state.connected ? 'BT' : '—';
    statusSignal.classList.toggle('active', state.connected);
    connectBtn.disabled = state.connected || state.connecting;
    disconnectBtn.disabled = !state.connected && !state.connecting;
  }

  function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

  function makeSessionToken() {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function saveSession() {
    const payload = { token: state.sessionToken, exp: Date.now() + SESSION_TTL_MS };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload));
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
    state.sessionToken = null;
  }

  function hasValidSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data.token || !data.exp || Date.now() > data.exp) return false;
      state.sessionToken = data.token;
      return true;
    } catch { return false; }
  }

  function setStatus(el, msg, type = '') {
    if (!el) return;
    el.textContent = msg;
    el.className = 'gate-error' + (type ? ' status-' + type : '');
  }

  function unlock() {
    state.unlocked = true;
    if (!state.sessionToken) state.sessionToken = makeSessionToken();
    saveSession();
    gate.classList.add('hidden');
    appShell.classList.remove('hidden');
    setStatus(passkeyStatus, '');
    setStatus(requestStatus, '');
    if (passkeyInput) passkeyInput.value = '';
    log('Access granted. Protected demo session initialized.', 'ok');
    log('Developer lead: Hazem Soussi. Unauthorized reuse is prohibited.', 'warn');
    updateUI();
  }

  function lock(reason = 'Session locked.') {
    disconnect(true);
    state.unlocked = false;
    clearSession();
    appShell.classList.add('hidden');
    gate.classList.remove('hidden');
    if (reason !== 'Session locked.') setStatus(passkeyStatus, reason, 'err');
  }

  // ---------- Tabs ----------
  function switchTab(tab) {
    document.querySelectorAll('.gate-tab').forEach(btn => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.gate-panel').forEach(panel => {
      panel.classList.toggle('hidden', panel.id !== `panel-${tab}`);
    });
  }
  document.querySelectorAll('.gate-tab').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll('[data-switch]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.getAttribute('data-switch')));
  });

  // ---------- Request Access ----------
  function generatePasskey() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    let raw = '';
    for (let i = 0; i < bytes.length; i++) raw += chars[bytes[i] % chars.length];
    return `EVO-${raw.slice(0,4)}-${raw.slice(4,8)}-${raw.slice(8,12)}`;
  }

  requestForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('req-name').value.trim();
    const username = $('req-username').value.trim();
    const email = $('req-email').value.trim();
    const message = $('req-reason').value.trim();
    if (!name || !username || !email) {
      setStatus(requestStatus, 'Please fill in name, username/profile, and email.', 'err');
      return;
    }

    requestSubmit.disabled = true;
    requestSubmit.textContent = 'Generating secure request...';
    setStatus(requestStatus, 'Generating your passkey and secure request...', '');

    try {
      const passkey = generatePasskey();
      const hash = await sha256(passkey);
      const issueTitle = `Access Request: ${name}`;
      const issueBody = [
        '## EvoControl Access Request',
        '',
        `- **Name:** ${name}`,
        `- **Username/Profile:** ${username}`,
        `- **Email:** ${email}`,
        `- **Message:** ${message || '(No message provided)'}`,
        `- **Requested at:** ${new Date().toISOString()}`,
        '',
        '## Generated Passkey (inactive until approved)',
        '',
        `- **Passkey:** \`${passkey}\``,
        `- **SHA-256:** \`${hash}\``,
        '',
        '## Owner action',
        '',
        '1. Review the requester.',
        '2. If approved, add the SHA-256 hash to `ALLOWED_PASSKEY_HASHES` in `app.js`.',
        '3. Commit and push to `main` to redeploy.',
        '4. Send the passkey to the requester by email.',
        '',
        '> The passkey does not work until the hash is added and deployed by Hazem Soussi.',
      ].join('\n');

      const issueUrl = `https://github.com/hazem-soussi-HA/evocraft-robot-control/issues/new?title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(issueBody)}`;

      setStatus(requestStatus, '', 'ok');
      requestStatus.innerHTML = '';
      const wrap = document.createElement('div');
      wrap.style.display = 'grid';
      wrap.style.gap = '.6rem';
      wrap.innerHTML = `
        <div style="color:var(--ok);font-weight:600;">Request prepared. Passkey generated (inactive until Hazem approves).</div>
        <div style="font-size:.82rem;color:var(--muted);line-height:1.55;">Submit this request on GitHub so Hazem receives it. The passkey below will only work after Hazem adds its hash and redeploys.</div>
        <div style="display:flex;gap:.5rem;align-items:stretch;">
          <div id="generated-passkey" style="flex:1;padding:.75rem 1rem;background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.08);border-radius:10px;font-family:var(--mono);font-size:.82rem;color:var(--text);word-break:break-all;"><strong style="color:var(--muted);font-weight:600;">Passkey:</strong> <span id="generated-passkey-value">${passkey}</span></div>
          <button type="button" class="btn btn-secondary" id="copy-passkey-btn" style="padding:.75rem 1rem;white-space:nowrap;">Copy</button>
        </div>
      `;
      const copyBtn = wrap.querySelector('#copy-passkey-btn');
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(passkey);
          copyBtn.textContent = 'Copied!';
          setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1600);
        } catch {
          copyBtn.textContent = 'Copy failed';
          setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1600);
        }
      });

      const link = document.createElement('a');
      link.href = issueUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'btn btn-primary';
      link.style.width = '100%';
      link.style.textDecoration = 'none';
      link.textContent = 'Submit Request on GitHub';
      wrap.appendChild(link);
      const note = document.createElement('div');
      note.style.fontSize = '.78rem';
      note.style.color = 'var(--muted-2)';
      note.textContent = 'A GitHub account is needed to submit the issue. If you don’t have one, copy the passkey and email your request to hazem.soussi@gmail.com.';
      wrap.appendChild(note);
      requestStatus.appendChild(wrap);
    } catch (err) {
      setStatus(requestStatus, 'Could not generate the request. Please try again.', 'err');
    } finally {
      requestSubmit.disabled = false;
      requestSubmit.textContent = 'Generate Secure Request';
    }
  });

  // ---------- Passkey Gate ----------
  function loadAttempts() {
    try {
      const raw = localStorage.getItem(ATTEMPT_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      state.failedPasskeyAttempts = Number(data.failedPasskeyAttempts || 0);
      state.passkeyLockoutUntil = Number(data.passkeyLockoutUntil || 0);
    } catch {}
  }
  function saveAttempts() {
    localStorage.setItem(ATTEMPT_KEY, JSON.stringify({
      failedPasskeyAttempts: state.failedPasskeyAttempts,
      passkeyLockoutUntil: state.passkeyLockoutUntil,
    }));
  }
  function passkeyLockoutRemaining() {
    return Math.max(0, state.passkeyLockoutUntil - Date.now());
  }

  passkeyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const remaining = passkeyLockoutRemaining();
    if (remaining > 0) {
      setStatus(passkeyStatus, `Too many attempts. Try again in ${Math.ceil(remaining / 1000)}s.`, 'err');
      return;
    }
    const key = passkeyInput.value.trim();
    if (!key) {
      setStatus(passkeyStatus, 'Passkey is required.', 'err');
      return;
    }
    setStatus(passkeyStatus, 'Verifying passkey...', '');
    try {
      const hash = await sha256(key);
      if (ALLOWED_PASSKEY_HASHES.has(hash)) {
        state.failedPasskeyAttempts = 0;
        state.passkeyLockoutUntil = 0;
        saveAttempts();
        notifyOwner(
          'EvoControl access granted',
          `A passkey was used at ${new Date().toISOString()} (hash prefix: ${hash.slice(0, 12)}...)`
        );
        unlock();
      } else {
        state.failedPasskeyAttempts += 1;
        if (state.failedPasskeyAttempts >= PASSKEY_MAX_ATTEMPTS) {
          state.passkeyLockoutUntil = Date.now() + PASSKEY_LOCKOUT_MS;
          state.failedPasskeyAttempts = 0;
          saveAttempts();
          setStatus(passkeyStatus, 'Too many failed attempts. Locked for 60 seconds.', 'err');
        } else {
          saveAttempts();
          const left = PASSKEY_MAX_ATTEMPTS - state.failedPasskeyAttempts;
          setStatus(passkeyStatus, `Invalid passkey. ${left} attempt(s) remaining before temporary lockout.`, 'err');
        }
        log('Failed passkey attempt blocked.', 'err');
      }
    } catch {
      setStatus(passkeyStatus, 'Verification failed. Please try again.', 'err');
    }
  });

  lockBtn.addEventListener('click', () => lock('Session locked.'));

  // ---------- Mock Connection ----------
  async function connect() {
    if (state.connected || state.connecting) return;
    const pin = (authPin.value || '').trim();
    if (!/^\d{6}$/.test(pin)) {
      log('Pairing rejected: PIN must be 6 digits.', 'err');
      return;
    }
    state.connecting = true;
    state.device = deviceSelect.value;
    setChecks({ auth: false, session: false, encrypt: false, integrity: false });
    updateUI();
    log(`Initiating secure pairing with ${state.device}...`, 'info');

    const steps = [
      { key: 'auth', msg: 'Identity verification passed.', delay: 450 },
      { key: 'session', msg: `Session token issued: ${state.sessionToken.slice(0, 12)}…`, delay: 500 },
      { key: 'encrypt', msg: 'Encrypted channel established (mock AES-GCM).', delay: 550 },
      { key: 'integrity', msg: 'Command integrity checks enabled.', delay: 400 },
    ];

    for (const step of steps) {
      await new Promise(r => setTimeout(r, step.delay));
      if (!state.connecting) return;
      setChecks(Object.fromEntries(steps.slice(0, steps.indexOf(step) + 1).map(s => [s.key, true])));
      log(step.msg, 'ok');
    }

    await new Promise(r => setTimeout(r, 350));
    if (!state.connecting) return;
    state.connecting = false;
    state.connected = true;
    state.signal = randomInt(72, 96);
    state.mode = 'IDLE';
    state.speed = 0;
    updateUI();
    log(`Connected to ${state.device}. Ready for commands.`, 'ok');
    startTelemetry();
  }

  function disconnect(silent = false) {
    state.connecting = false;
    const wasConnected = state.connected;
    state.connected = false;
    state.signal = 0;
    state.speed = 0;
    state.mode = 'IDLE';
    stopTelemetry();
    setChecks({ auth: false, session: false, encrypt: false, integrity: false });
    updateUI();
    if (wasConnected && !silent) log(`Disconnected from ${state.device}.`, 'warn');
  }

  connectBtn.addEventListener('click', connect);
  disconnectBtn.addEventListener('click', () => disconnect(false));

  // ---------- Telemetry ----------
  function startTelemetry() {
    stopTelemetry();
    state.telemetryTimer = setInterval(() => {
      if (!state.connected) return;
      // Battery drain slowly
      if (Math.random() < 0.08 && state.battery > 15) state.battery -= 1;
      // Signal fluctuation
      state.signal = Math.max(55, Math.min(99, state.signal + randomInt(-3, 3)));
      // Speed decay when idle
      if (state.mode === 'IDLE' && state.speed > 0) state.speed = Math.max(0, state.speed - 5);
      if (['FORWARD', 'BACKWARD', 'LEFT', 'RIGHT'].includes(state.mode) && Math.random() < 0.15) {
        state.speed = Math.max(0, state.speed + randomInt(-2, 2));
      }
      updateUI();
    }, 1800);
  }

  function stopTelemetry() {
    if (state.telemetryTimer) clearInterval(state.telemetryTimer);
    state.telemetryTimer = null;
  }

  // ---------- Commands ----------
  function normalizeCommand(raw) {
    return raw.trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function commandIntegrity(payload) {
    // Mock integrity checksum for demo
    let sum = 0;
    for (let i = 0; i < payload.length; i++) sum = (sum + payload.charCodeAt(i) * (i + 1)) % 65536;
    return sum.toString(16).padStart(4, '0');
  }

  async function dispatchCommand(raw) {
    const cmd = normalizeCommand(raw);
    if (!cmd) return;

    const now = Date.now();
    if (now - state.lastCommandAt < COMMAND_RATE_LIMIT_MS) {
      log('Rate limit: command dropped. Please wait.', 'warn');
      return;
    }
    state.lastCommandAt = now;

    if (!ALLOWED_COMMANDS.has(cmd)) {
      log(`Rejected unknown command: "${cmd}"`, 'err');
      return;
    }
    if (!state.connected) {
      log(`Cannot execute "${cmd}": robot not connected.`, 'err');
      return;
    }

    const checksum = commandIntegrity(`${state.sessionToken}:${state.device}:${cmd}:${Math.floor(now / 1000)}`);
    log(`CMD > ${cmd}  [chk:${checksum}]`, 'cmd');

    await new Promise(r => setTimeout(r, randomInt(120, 320)));

    switch (cmd) {
      case 'forward':
        state.mode = 'FORWARD'; state.speed = randomInt(18, 32);
        log('Robot moving forward.', 'ok'); break;
      case 'backward':
        state.mode = 'BACKWARD'; state.speed = randomInt(12, 22);
        log('Robot moving backward.', 'ok'); break;
      case 'left':
        state.mode = 'LEFT'; state.speed = randomInt(10, 18);
        log('Robot turning left.', 'ok'); break;
      case 'right':
        state.mode = 'RIGHT'; state.speed = randomInt(10, 18);
        log('Robot turning right.', 'ok'); break;
      case 'stop':
        state.mode = 'IDLE'; state.speed = 0;
        log('Robot stopped. Motors idle.', 'ok'); break;
      case 'scan':
        state.mode = 'SCAN'; state.speed = 0;
        log('Scanning environment... obstacles clear at 1.2m front.', 'ok');
        setTimeout(() => { if (state.connected && state.mode === 'SCAN') { state.mode = 'IDLE'; updateUI(); log('Scan complete.', 'info'); } }, 1400);
        break;
      case 'light':
        state.light = !state.light;
        log(state.light ? 'Headlight ON.' : 'Headlight OFF.', 'ok');
        document.getElementById('antenna').setAttribute('fill', state.light ? '#fde68a' : '#5EEAD4');
        break;
      case 'beep':
        log('Buzzer signal sent: BEEP.', 'ok');
        break;
      case 'home':
        state.mode = 'HOMING'; state.speed = 15;
        log('Returning to home position...', 'ok');
        setTimeout(() => { if (state.connected && state.mode === 'HOMING') { state.mode = 'IDLE'; state.speed = 0; updateUI(); log('Home position reached.', 'ok'); } }, 1800);
        break;
      case 'status':
        log(`Status: ${state.device} | battery ${state.battery}% | signal ${state.signal}% | mode ${state.mode} | speed ${state.speed}cm/s`, 'info');
        break;
    }
    updateUI();
  }

  document.querySelectorAll('[data-cmd]').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.classList.add('active');
      setTimeout(() => btn.classList.remove('active'), 150);
      dispatchCommand(btn.getAttribute('data-cmd'));
    });
  });

  sendCmd.addEventListener('click', () => {
    const v = commandInput.value;
    commandInput.value = '';
    dispatchCommand(v);
  });
  commandInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); sendCmd.click(); }
  });

  // ---------- Clock ----------
  function updateClock() {
    const d = new Date();
    clockEl.textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  updateClock();
  setInterval(updateClock, 15000);

  // ---------- Basic deterrents (not absolute security) ----------
  document.addEventListener('contextmenu', (e) => {
    // Allow in inputs for usability
    if (e.target.closest('input, textarea')) return;
    e.preventDefault();
  });
  document.addEventListener('keydown', (e) => {
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && ['s','p','u'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      log('Action blocked by demo protection policy.', 'warn');
    }
  });

  // ---------- Boot ----------
  loadAttempts();
  if (hasValidSession()) {
    unlock();
    log('Previous secure session restored.', 'info');
  } else {
    updateUI();
  }

  // Initial console line
  log('EvoControl demo loaded. Awaiting authorized access.', 'info');
})();
