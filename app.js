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

  // ---------- 3D Scene ----------
  let three = null;
  function init3D() {
    const canvas = $('robot-canvas');
    if (!canvas || !window.THREE) return;
    const THREE = window.THREE;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0b1220, 8, 22);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 5.5, 8);
    camera.lookAt(0, 0.8, 0);

    const ambient = new THREE.AmbientLight(0xbfdcff, 0.75);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xffffff, 1.1);
    dir.position.set(4, 8, 5);
    scene.add(dir);
    const accent = new THREE.PointLight(0x5eead4, 1.2, 20);
    accent.position.set(-3, 3, 2);
    scene.add(accent);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshStandardMaterial({ color: 0x0f1a28, roughness: 0.95, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    scene.add(floor);

    const grid = new THREE.GridHelper(30, 30, 0x2dd4bf, 0x1f334d);
    grid.position.y = 0.01;
    scene.add(grid);

    const robot = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1a2a42, metalness: 0.35, roughness: 0.45 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0e1726, metalness: 0.2, roughness: 0.6 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x2dd4bf, emissiveIntensity: 0.8 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1.8), bodyMat);
    body.position.y = 0.75;
    robot.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(1, 0.65, 0.9), bodyMat);
    head.position.set(0, 1.45, 0.15);
    robot.add(head);

    const eyeGeo = new THREE.SphereGeometry(0.09, 16, 16);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x60a5fa, emissiveIntensity: 1.2 });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat); eyeL.position.set(-0.22, 1.47, 0.62); robot.add(eyeL);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat); eyeR.position.set(0.22, 1.47, 0.62); robot.add(eyeR);

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 12), darkMat);
    antenna.position.set(0, 1.92, 0.15); robot.add(antenna);
    const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), glowMat);
    antennaTip.position.set(0, 2.12, 0.15); robot.add(antennaTip);

    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 20);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    const wheelPositions = [[-0.78,0.28,0.55],[0.78,0.28,0.55],[-0.78,0.28,-0.55],[0.78,0.28,-0.55]];
    wheelPositions.forEach(p => { const w = new THREE.Mesh(wheelGeo, wheelMat); w.position.set(...p); robot.add(w); });

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.05), glowMat);
    visor.position.set(0, 1.3, 0.62);
    robot.add(visor);

    scene.add(robot);

    const trail = [];
    const trailMax = 80;
    const trailMat = new THREE.LineBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.6 });
    let trailLine = null;

    function resize() {
      const w = canvas.clientWidth || 280;
      const h = canvas.clientHeight || 190;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);

    let heading = 0; // radians, 0 faces +Z
    let pos = new THREE.Vector3(0, 0, 0);
    let last = performance.now();
    let scanAngle = 0;

    function updateTrail() {
      trail.push(pos.clone());
      if (trail.length > trailMax) trail.shift();
      if (trailLine) scene.remove(trailLine);
      if (trail.length > 1) {
        const pts = trail.map(p => new THREE.Vector3(p.x, 0.03, p.z));
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        trailLine = new THREE.Line(geo, trailMat);
        scene.add(trailLine);
      }
    }

    function animate(now) {
      requestAnimationFrame(animate);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const moving = state.connected && state.mode !== 'IDLE' && state.mode !== 'SCAN' && state.mode !== 'HOMING';
      const speed = (state.speed || 0) * 0.02; // scale cm/s to units/s

      if (state.connected) {
        if (state.mode === 'FORWARD') { pos.x += Math.sin(heading) * speed * dt; pos.z += Math.cos(heading) * speed * dt; }
        if (state.mode === 'BACKWARD') { pos.x -= Math.sin(heading) * speed * dt; pos.z -= Math.cos(heading) * speed * dt; }
        if (state.mode === 'LEFT') { heading += 1.8 * dt; }
        if (state.mode === 'RIGHT') { heading -= 1.8 * dt; }
        if (state.mode === 'SCAN') { scanAngle += dt * 2.5; heading += Math.sin(scanAngle) * 0.01; head.rotation.y = Math.sin(scanAngle * 1.4) * 0.7; }
        else { head.rotation.y *= 0.9; }
        if (state.mode === 'HOMING') {
          const dirHome = pos.clone().multiplyScalar(-1);
          const dist = dirHome.length();
          if (dist > 0.05) {
            dirHome.normalize();
            pos.add(dirHome.multiplyScalar(speed * dt));
            heading = Math.atan2(-pos.x, -pos.z);
          } else { pos.set(0,0,0); }
        }
      }

      // bounds
      pos.x = Math.max(-10, Math.min(10, pos.x));
      pos.z = Math.max(-10, Math.min(10, pos.z));

      robot.position.set(pos.x, 0, pos.z);
      robot.rotation.y = heading;

      // camera follow
      const camTarget = new THREE.Vector3(pos.x, 1.2, pos.z);
      const camPos = new THREE.Vector3(pos.x - Math.sin(heading) * 5.5, 4.8, pos.z - Math.cos(heading) * 5.5);
      camera.position.lerp(camPos, 0.04);
      camera.lookAt(camTarget);

      // antenna glow when connected
      const lit = state.light;
      antennaTip.material.color.setHex(lit ? 0xfde68a : 0x5eead4);
      antennaTip.material.emissive.setHex(lit ? 0xfbbf24 : 0x2dd4bf);
      antennaTip.material.emissiveIntensity = state.connected ? (lit ? 1.6 : 0.8 + Math.sin(now * 0.005) * 0.4) : 0.15;

      if (state.connected && (state.mode === 'FORWARD' || state.mode === 'BACKWARD' || state.mode === 'HOMING') && Math.random() < 0.15) updateTrail();

      renderer.render(scene, camera);
    }
    requestAnimationFrame(animate);

    three = { renderer, scene, camera, robot, pos, getHeading: () => heading, reset: () => { pos.set(0,0,0); heading = 0; trail.length = 0; if (trailLine) { scene.remove(trailLine); trailLine = null; } } };
  }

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
  init3D();
  updateUI();
  log('EvoControl demo ready. Lead developer: Hazem Soussi.', 'ok');
  log('Demo mode: commands are simulated for portfolio presentation.', 'info');
})();
