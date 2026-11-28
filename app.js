(() => {
  'use strict';

  // ============================================================
  // EvoControl — Protected Demo
  // Lead Developer: Hazem Soussi
  // © 2026 Hazem Soussi. All rights reserved.
  // ============================================================

  const ALLOWED_COMMANDS = new Set(['forward', 'backward', 'left', 'right', 'stop', 'scan', 'light', 'beep', 'home', 'status']);
  const COMMAND_RATE_LIMIT_MS = 350;

  const $ = (id) => document.getElementById(id);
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
  const contactForm = $('contact-form');
  const contactStatus = $('contact-status');

  const state = {
    connected: false,
    connecting: false,
    device: 'EVO-01',
    battery: 84,
    signal: 0,
    speed: 0,
    mode: 'IDLE',
    light: false,
    lastCommandAt: 0,
    telemetryTimer: null,
  };

  // ---------- Utilities ----------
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
      { key: 'session', msg: 'Session token issued: demo-session-active', delay: 500 },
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

    const checksum = commandIntegrity(`demo:${state.device}:${cmd}:${Math.floor(now / 1000)}`);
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

  // ---------- Contact ----------
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('contact-name').value.trim();
      const email = $('contact-email').value.trim();
      const message = $('contact-message').value.trim();
      if (!name || !email || !message) {
        contactStatus.textContent = 'Please fill in all fields.';
        contactStatus.style.color = 'var(--danger)';
        return;
      }
      const subject = `EvoControl / Portfolio Contact — ${name}`;
      const body = `Name: ${name}\nEmail: ${email}\n\n${message}`;
      window.location.href = `mailto:hazem.soussi@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      contactStatus.textContent = 'Your email client should open with the message.';
      contactStatus.style.color = 'var(--ok)';
    });
  }

  // ---------- Boot ----------
  updateUI();
  log('EvoControl demo ready. Lead developer: Hazem Soussi.', 'ok');
  log('Demo mode: commands are simulated for portfolio presentation.', 'info');
})();
