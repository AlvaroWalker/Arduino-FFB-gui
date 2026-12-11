/* ============================================================================
   FFB Control Center — aplicação (Web Serial + Gamepad API)
   Protocolo: comandos RS232 do fw-v250 terminados em CR, respostas CRLF,
   taxa 115200 (mesma da GUI Processing). Ver docs/RS232 commands info.txt.
   ============================================================================ */
'use strict';
/* S (schema) é declarado em screens.js e compartilhado entre os scripts clássicos. */
const LS_PROFILES = 'ffbcc.profiles.v1';
const LS_ACTIVE = 'ffbcc.activeProfile.v1';
const LS_SETTINGS = 'ffbcc.settings.v1';

/* ---------------- estado ---------------- */
function loadProfiles() {
  try {
    const raw = localStorage.getItem(LS_PROFILES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && Object.keys(parsed).length) return parsed;
    }
  } catch (e) { /* localStorage indisponível: usa sementes */ }
  return S.SEED_PROFILES();
}
function loadSettings() {
  const dflt = { simulation: false, confirmDangerous: true, autoReconnect: true };
  try { return Object.assign(dflt, JSON.parse(localStorage.getItem(LS_SETTINGS) || '{}')); }
  catch (e) { return dflt; }
}

const state = {
  currentRoute: 'overview',
  connState: 'disconnected', // disconnected | connecting | connected | error
  get connected() { return this.connState === 'connected'; },
  firmware: { version: '', options: new Set(), raw: '' },
  encoderState: null,
  pwmSteps: null,
  appliedFromDevice: false,
  lastReadAt: '',
  profiles: loadProfiles(),
  activeProfileId: localStorage.getItem(LS_ACTIVE) || 'gt3',
  appliedConfig: S.factoryDefaults(),
  draftConfig: S.factoryDefaults(),
  appSettings: loadSettings(),
  telemetry: {
    wheelAngle: 0, angleSource: 'none', // gamepad | simulation | none
    requestedForce: 0, appliedForce: 0, clippingCount: 0,
    clippingHistory: [12, 18, 25, 42, 68, 84, 72, 48, 35, 28, 40, 52, 61, 45, 38, 40],
    monitorLast: null, monitorHistory: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    simSine: false, manualTouched: false,
  },
  calibration: { step: 1, areaChecked: false, torqueSafeChecked: false, centerCaptured: false, limitsCaptured: false },
  safety: { areaClearConfirmed: false },
  logFilter: 'ALL',
  logs: [],
  flash: { ports: [], selectedPort: '', board: 'leonardo', file: '', log: [], stage: -1, running: false, done: false, error: '', listening: false, filters: { encoder: 'all', output: 'all', feats: [] } },
};
if (!state.profiles[state.activeProfileId]) state.activeProfileId = Object.keys(state.profiles)[0];
state.draftConfig = JSON.parse(JSON.stringify(state.profiles[state.activeProfileId].config));
state.appliedConfig = JSON.parse(JSON.stringify(state.draftConfig));

function saveProfiles() {
  try { localStorage.setItem(LS_PROFILES, JSON.stringify(state.profiles)); } catch (e) {}
}
function saveSettings() {
  try { localStorage.setItem(LS_SETTINGS, JSON.stringify(state.appSettings)); } catch (e) {}
}
function hasPendingChanges() {
  return JSON.stringify(state.appliedConfig) !== JSON.stringify(state.draftConfig);
}
const ROUTE_TITLES = {
  overview: 'Visão geral', wheel: 'Volante', ffb: 'Force Feedback', effects: 'Efeitos',
  calibration: 'Calibração', profiles: 'Perfis', diagnostics: 'Diagnóstico', firmware: 'Atualização', settings: 'Configurações',
};

/* ---------------- logs e toasts ---------------- */
function addLog(level, source, msg) {
  const now = new Date();
  const time = now.toTimeString().split(' ')[0] + '.' + String(now.getMilliseconds()).padStart(3, '0');
  state.logs.unshift({ time, level, source, msg });
  if (state.logs.length > 100) state.logs.pop();
}
function showToast(type, title, message) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'pointer-events-auto rounded-xl border p-3.5 flex items-start gap-3 transition-all duration-200';
  toast.style.backgroundColor = 'var(--surface-2)';
  toast.style.borderColor = type === 'success' ? 'rgba(53, 200, 138, 0.45)' :
    type === 'warning' ? 'rgba(242, 184, 75, 0.45)' :
    type === 'danger' ? 'rgba(239, 98, 108, 0.45)' : 'var(--border-strong)';
  const iconName = type === 'success' ? 'check-circle-2' : type === 'warning' ? 'alert-triangle' : type === 'danger' ? 'x-octagon' : 'info';
  const iconColor = type === 'success' ? 'var(--success)' : type === 'warning' ? 'var(--warning)' : type === 'danger' ? 'var(--danger)' : 'var(--info)';
  toast.innerHTML = `
    <i data-lucide="${iconName}" class="w-4 h-4 mt-0.5 flex-shrink-0" style="color: ${iconColor};"></i>
    <div class="flex-1 min-w-0">
      <div class="text-[13px] font-semibold" style="color: var(--text-primary);">${esc(title)}</div>
      <div class="text-[12px] mt-0.5" style="color: var(--text-secondary);">${esc(message)}</div>
    </div>
    <button class="text-slate-400 hover:text-white p-0.5" onclick="this.parentElement.remove()" aria-label="Fechar notificação"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>`;
  container.appendChild(toast);
  lucide.createIcons();
  setTimeout(() => { if (toast.parentElement) toast.remove(); }, 4200);
}

/* ---------------- modal de confirmação ---------------- */
let modalResolve = null;
function showConfirmModal({ title, body, confirmLabel = 'Confirmar', danger = false }) {
  const doConfirm = !state.appSettings.confirmDangerous && !danger;
  if (doConfirm) return Promise.resolve(true);
  return new Promise(resolve => {
    modalResolve = resolve;
    const overlay = document.getElementById('modal-overlay');
    const box = document.getElementById('modal-box');
    box.innerHTML = `
      <div class="flex items-start gap-3 mb-3">
        <i data-lucide="${danger ? 'alert-octagon' : 'help-circle'}" class="w-5 h-5 flex-shrink-0 mt-0.5" style="color: ${danger ? 'var(--danger)' : 'var(--warning)'};"></i>
        <h3 class="text-[16px] font-bold">${esc(title)}</h3>
      </div>
      <p class="text-[13px] mb-5" style="color: var(--text-secondary);">${body}</p>
      <div class="flex justify-end gap-2">
        <button class="ds-btn ds-btn-secondary" onclick="closeModal(false)">Cancelar</button>
        <button class="ds-btn ${danger ? 'ds-btn-danger-solid' : 'ds-btn-primary'}" onclick="closeModal(true)">${esc(confirmLabel)}</button>
      </div>`;
    overlay.classList.remove('hidden'); overlay.classList.add('flex');
    lucide.createIcons();
  });
}
function closeModal(result) {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.add('hidden'); overlay.classList.remove('flex');
  if (modalResolve) { const r = modalResolve; modalResolve = null; r(!!result); }
}

/* ---------------- transporte serial (Web Serial ou Rust/Tauri) ----------------
   No app desktop (Tauri), a porta é aberta pelo backend Rust (crate serialport)
   e as linhas chegam pelo evento "serial-line"; no navegador, usa Web Serial.
   As telas e o protocolo de comandos são os MESMOS nos dois modos. */
const serial = { port: null, reader: null, writer: null, buffer: '', pending: null, reading: false, tauriListening: false };
function isTauriApp() {
  return !!(window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.event);
}

function handleSerialLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;
  if (serial.pending) {
    if (serial.pending.validate(trimmed)) {
      const p = serial.pending; serial.pending = null;
      clearTimeout(p.timer); p.resolve(trimmed);
      return;
    }
    // Linha que não é a resposta esperada: pode ser o Monitor FFB fluindo.
    handleMonitorLine(trimmed);
    return;
  }
  handleMonitorLine(trimmed);
}
function handleMonitorLine(line) {
  // Monitor FFB (bit 4): números inteiros (command.x) ou "x y" em fw 2 eixos.
  const parts = line.split(/\s+/).map(Number);
  if (parts.some(isNaN) || parts.length === 0 || parts.length > 2) return;
  const mag = Math.min(100, Math.round(Math.abs(parts[0]) / 327.67));
  state.telemetry.monitorLast = { raw: parts[0], pct: mag };
  state.telemetry.monitorHistory.shift();
  state.telemetry.monitorHistory.push(mag);
}

async function serialWrite(text) {
  if (isTauriApp()) {
    await window.__TAURI__.core.invoke('serial_write', { data: text });
    return;
  }
  if (!serial.writer) throw new Error('Porta serial não aberta');
  await serial.writer.write(new TextEncoder().encode(text));
}
async function serialRequest(cmd, validate, timeoutMs = 2500) {
  if (serial.pending) throw new Error('Comando anterior ainda aguardando resposta');
  const promise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (serial.pending) { serial.pending = null; reject(new Error(`Sem resposta ao comando ${cmd} (timeout)`)); }
    }, timeoutMs);
    serial.pending = { resolve, reject, validate, timer };
  });
  await serialWrite(cmd + '\r');
  return promise;
}
const vIntList = n => line => { const a = line.split(/\s+/).filter(Boolean); return a.length === n && a.every(x => /^-?\d+$/.test(x)); };
const vIsOne = line => line.trim() === '1';
const vAny = line => line.length > 0;
const vVersion = line => /fw-v\d+/i.test(line) || /v\d+/i.test(line);

async function readLoop() {
  serial.reading = true;
  const decoder = new TextDecoder();
  try {
    while (serial.port && serial.port.readable && serial.reading) {
      const { value, done } = await serial.reader.read();
      if (done) break;
      serial.buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = serial.buffer.indexOf('\n')) >= 0) {
        const line = serial.buffer.slice(0, idx).replace(/\r$/, '');
        serial.buffer = serial.buffer.slice(idx + 1);
        handleSerialLine(line);
      }
    }
  } catch (e) { /* porta fechada */ }
  serial.reading = false;
}

async function serialConnect(grantedPort = null) {
  if (isTauriApp()) {
    const chosen = await window.__TAURI__.core.invoke('serial_connect', { portName: grantedPort || null });
    serial.port = { tauri: true, name: chosen };
    if (!serial.tauriListening) {
      serial.tauriListening = true;
      await window.__TAURI__.event.listen('serial-line', e => handleSerialLine(String(e.payload)));
      await window.__TAURI__.event.listen('serial-closed', () => {
        if (state.connState === 'connected') {
          state.connState = 'disconnected';
          addLog('WARN', 'USB_CDC', 'Porta serial fechada (dispositivo/driver).');
          showToast('warning', 'Volante desconectado', 'A porta serial foi fechada. Edições locais preservadas.');
          updateGlobalBars(); renderCurrentRoute();
        }
      });
    }
    return;
  }
  if (!navigator.serial) {
    throw new Error('Web Serial não disponível: use Chrome ou Edge atualizado, em página segura (https ou localhost).');
  }
  serial.port = grantedPort || await navigator.serial.requestPort();
  await serial.port.open({ baudRate: S.BAUD });
  serial.writer = serial.port.writable.getWriter();
  serial.reader = serial.port.readable.getReader();
  serial.buffer = '';
  readLoop();
}
async function serialDisconnect() {
  if (isTauriApp() && serial.port && serial.port.tauri) {
    try { await window.__TAURI__.core.invoke('serial_disconnect'); } catch (e) {}
    serial.port = null;
    if (serial.pending) { clearTimeout(serial.pending.timer); serial.pending = null; }
    return;
  }
  serial.reading = false;
  try { if (serial.reader) await serial.reader.cancel(); } catch (e) {}
  try { if (serial.reader) serial.reader.releaseLock(); } catch (e) {}
  try { if (serial.writer) serial.writer.releaseLock(); } catch (e) {}
  try { if (serial.port) await serial.port.close(); } catch (e) {}
  serial.port = serial.reader = serial.writer = null;
  if (serial.pending) { clearTimeout(serial.pending.timer); serial.pending = null; }
}

/* ---------------- leitura do dispositivo ---------------- */
function configFromU(line) {
  const nums = line.trim().split(/\s+/).map(Number);
  if (nums.length < 16) throw new Error('Resposta U inesperada: ' + line);
  const m = {};
  S.U_FIELDS.forEach((f, i) => { m[f] = nums[i]; });
  const cfg = S.factoryDefaults();
  cfg.rotationAngle = m.rotationAngle; cfg.cpr = m.cpr;
  ['generalGain','constantGain','damperGain','frictionGain','periodicGain','springGain','inertiaGain','centeringGain','stopGain']
    .forEach(k => { cfg[k] = m[k]; });
  cfg.minTorque = Math.round((m.minTorqueRaw || 0) / 10 * 10) / 10;
  cfg.brakePressure = m.brakePressure;
  const d = S.parseDesktopByte(m.desktopByte || 0);
  cfg.desktop = d.desktop; cfg.ffbAxisIndex = Math.min(4, d.ffbAxisIndex);
  if (state.firmware.options.has('g')) cfg.dac = S.parseDacByte(m.pwmByte || 0);
  else cfg.pwm = S.parsePwmByte(m.pwmByte || 0);
  state.pwmSteps = m.pwmSteps;
  return cfg;
}
function stampRead() {
  state.lastReadAt = 'às ' + new Date().toLocaleTimeString('pt-BR');
}
async function queryVersion() {
  const line = await serialRequest('V', vVersion);
  state.firmware.raw = line.trim();
  const mm = line.match(/fw-v(\d+)([a-z]*)/i);
  if (mm) {
    state.firmware.version = 'fw-v' + mm[1] + mm[2].toLowerCase();
    state.firmware.options = new Set(mm[2].toLowerCase().split(''));
  } else {
    state.firmware.version = line.trim();
    state.firmware.options = new Set();
  }
  addLog('OK', 'FIRMWARE', `Versão lida: ${state.firmware.version} (opções: ${[...state.firmware.options].join('') || 'nenhuma'}).`);
}
async function queryAll() {
  const u = await serialRequest('U', vIntList(16));
  state.appliedConfig = configFromU(u);
  state.appliedFromDevice = true;
  stampRead();
  try {
    const s = await serialRequest('S', vIntList(1));
    state.encoderState = parseInt(s, 10);
  } catch (e) { state.encoderState = null; }
}

/* ---------------- conexão (botão da topbar) ---------------- */
async function toggleDeviceConnection() {
  if (state.connState === 'connected' || state.connState === 'connecting') {
    state.connState = 'disconnected';
    await serialDisconnect();
    state.firmware.version = ''; state.firmware.options = new Set();
    state.encoderState = null; state.pwmSteps = null; state.appliedFromDevice = false;
    addLog('WARN', 'USB_CDC', 'Desconectado pelo usuário. Edições locais preservadas.');
    showToast('warning', 'Volante desconectado', 'Edições locais preservadas. Controles de hardware desabilitados.');
    updateGlobalBars(); renderCurrentRoute();
    return;
  }
  state.connState = 'connecting';
  updateGlobalBars();
  try {
    await serialConnect();
    await queryVersion();
    await queryAll();
    state.draftConfig = JSON.parse(JSON.stringify(state.appliedConfig));
    state.connState = 'connected';
    addLog('OK', 'USB_CDC', `Conectado (${S.BAUD} baud). Configuração lida do dispositivo (U/V/S).`);
    showToast('success', 'Dispositivo conectado', `Comunicação serial restabelecida. Firmware ${state.firmware.version || 'lido'}.`);
  } catch (e) {
    state.connState = 'error';
    addLog('ERR', 'USB_CDC', 'Falha ao conectar: ' + e.message);
    showToast('danger', 'Falha ao conectar', e.message);
    await serialDisconnect().catch(() => {});
  }
  updateGlobalBars(); renderCurrentRoute();
}

/* ---------------- aplicação de alterações ---------------- */
function rawValue(param, displayValue) {
  return param.scaleToRaw ? Math.round(Number(displayValue) * param.scaleToRaw) : Math.round(Number(displayValue));
}
function outputByte(cfg) {
  return state.firmware.options.has('g') ? S.dacByte(cfg) : S.pwmByte(cfg);
}
async function applyChanges() {
  if (!state.connected) {
    showToast('danger', 'Falha ao aplicar', 'Dispositivo desconectado. Reconecte o USB antes de enviar parâmetros.');
    return;
  }
  // Mudança de PWM/DAC exige reinício: confirmar ANTES de enviar qualquer coisa.
  const outChanged = outputByte(state.draftConfig) !== outputByte(state.appliedConfig);
  if (outChanged) {
    const ok = await showConfirmModal({
      title: 'Reinício do Arduino necessário',
      body: 'A configuração de saída muda neste envio (comando W). Ela é gravada na EEPROM, mas <strong>só passa a valer após reiniciar o Arduino</strong> (reconfigura os timers). Não envie outros comandos até reiniciar. Deseja continuar e enviar os demais parâmetros agora?',
      confirmLabel: 'Continuar e aplicar', danger: true,
    });
    if (!ok) return;
  }
  const btn = document.getElementById('btn-apply-changes');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i><span>Aplicando...</span>`;
    lucide.createIcons();
  }
  try {
    const a = state.appliedConfig, d = state.draftConfig;
    const sent = [];
    for (const p of S.PARAMS) {
      if (Number(d[p.id]) !== Number(a[p.id])) {
        await serialRequest(`${p.cmd} ${rawValue(p, d[p.id])}`, vIsOne);
        sent.push(p.cmd);
      }
    }
    if (S.desktopByte(d) !== S.desktopByte(a)) {
      await serialRequest(`E ${S.desktopByte(d)}`, vIsOne);
      sent.push('E');
    }
    if (outChanged) {
      await serialRequest(`W ${outputByte(d)}`, vIntList(1));
      sent.push('W');
      showToast('warning', 'Saída PWM/DAC enviada', 'Reinicie o Arduino (desconecte/reconecte o USB) para a nova configuração valer.');
    }
    if (!state.firmware.options.has('p') && sent.length) {
      await serialRequest('A', vIsOne);
      sent.push('A (EEPROM)');
    }
    await queryAll();
    const confirmed = JSON.stringify(state.appliedConfig) === JSON.stringify(state.draftConfig);
    if (confirmed) {
      addLog('OK', 'FIRMWARE', `Parâmetros aplicados e confirmados (comandos: ${sent.join(', ') || 'nenhum'}).`);
      showToast('success', 'Configurações aplicadas', `Configurações aplicadas e confirmadas pelo dispositivo (${state.firmware.version}).`);
      state.profiles[state.activeProfileId].config = JSON.parse(JSON.stringify(state.draftConfig));
      state.profiles[state.activeProfileId].updatedAt = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
      saveProfiles(); syncTopbarSelect();
    } else {
      addLog('WARN', 'FIRMWARE', 'Aplicação divergente: dispositivo devolveu valores diferentes dos enviados. Edições preservadas na tela.');
      showToast('warning', 'Aplicação não confirmada por completo', 'O dispositivo devolveu valores diferentes. Suas edições foram mantidas — revise e aplique novamente.');
    }
  } catch (e) {
    addLog('ERR', 'FIRMWARE', 'Falha ao aplicar: ' + e.message);
    showToast('danger', 'Falha ao aplicar', 'Não foi possível confirmar a aplicação (' + e.message + '). Os valores editados foram mantidos nesta tela.');
  }
  updateGlobalBars(); renderCurrentRoute();
}
function discardChanges() {
  state.draftConfig = JSON.parse(JSON.stringify(state.appliedConfig));
  updateGlobalBars(); renderCurrentRoute();
  showToast('info', 'Alterações descartadas', 'Os controles voltaram ao último estado confirmado no dispositivo.');
}

/* ---------------- ações imediatas do firmware ---------------- */
async function cmdExpectOne(cmd, okMsg) {
  if (!state.connected) { showToast('warning', 'Desconectado', 'Conecte o volante para enviar comandos ao firmware.'); return false; }
  try {
    await serialRequest(cmd, vIsOne);
    if (okMsg) showToast('success', okMsg.title, okMsg.body);
    return true;
  } catch (e) {
    showToast('danger', 'Falha no comando ' + cmd, e.message);
    return false;
  }
}
async function centerWheelNow() {
  if (await cmdExpectOne('C', { title: 'Centro atualizado', body: 'A posição atual foi registrada como 0.0° no controlador (comando C).' })) {
    addLog('OK', 'CALIBRATION', 'Centro definido pelo comando C.');
  }
}
async function captureCenter() {
  if (!state.connected) return;
  if (await cmdExpectOne('C', null)) {
    state.calibration.centerCaptured = true;
    addLog('OK', 'CALIBRATION', 'Captura de centro pelo assistente (comando C).');
    showToast('success', 'Centro capturado', 'Posição atual registrada como 0.0° no controlador.');
    renderCurrentRoute();
  }
}
async function recalibrateEncoder() {
  if (!state.connected) return;
  const hasZ = state.firmware.options.has('z');
  const ok = await showConfirmModal({
    title: 'Recalibrar encoder (R)',
    danger: true, confirmLabel: 'Recalibrar agora',
    body: hasZ
      ? 'O volante vai girar até encontrar o pulso <strong>Z-index</strong> do encoder e usará esse ponto como 0°. Depois, volte o aro ao centro com as mãos, envie o comando <strong>C</strong> (tela Volante) e salve com <strong>A</strong>.'
      : 'Sem Z-index, este procedimento <strong>gira o volante até o batente mecânico</strong> para detectar o limite. <strong>Só use com batentes físicos instalados</strong> e as mãos fora do aro durante o movimento.',
  });
  if (!ok) return;
  try {
    await serialWrite('R\r');
    addLog('WARN', 'CALIBRATION', 'Recalibração de encoder iniciada (R). Aguardando o firmware concluir…');
    showToast('warning', 'Recalibração iniciada', 'Aguarde o volante parar antes de enviar novos comandos.');
    await new Promise(r => setTimeout(r, 2500));
    try { state.encoderState = parseInt(await serialRequest('S', vIntList(1)), 10); } catch (e) {}
    addLog('OK', 'CALIBRATION', 'Recalibração concluída. Estado do encoder: ' + encoderStateLabel() + '.');
    renderCurrentRoute();
  } catch (e) {
    showToast('danger', 'Falha na recalibração', e.message);
  }
}
async function resetZIndex() {
  if (await cmdExpectOne('Z', { title: 'Offset Z-index resetado', body: 'O deslocamento do Z-index foi zerado (comando Z). Recentralize (C) e salve (A).' })) {
    addLog('OK', 'CALIBRATION', 'Offset Z-index resetado (Z).');
  }
}
async function recalibratePedals() {
  if (await cmdExpectOne('P', { title: 'Pedais recalibrados', body: 'A calibração dos eixos de pedal foi reiniciada (comando P).' })) {
    addLog('OK', 'CALIBRATION', 'Recalibração de pedais iniciada (P).');
  }
}
async function finishCalibration() {
  if (!state.connected) return;
  if (await cmdExpectOne('A', { title: 'Calibração salva', body: 'Configurações gravadas na EEPROM do Arduino (comando A).' })) {
    state.calibration = { step: 1, areaChecked: false, torqueSafeChecked: false, centerCaptured: false, limitsCaptured: false };
    addLog('OK', 'CALIBRATION', 'Calibração salva na EEPROM (A).');
    navigate('overview');
  }
}
async function sendPwmConfigNow() {
  if (!state.connected) return;
  const isDac = state.firmware.options.has('g');
  const ok = await showConfirmModal({
    title: `Enviar ${isDac ? 'DAC' : 'PWM'} agora (W)`,
    danger: true, confirmLabel: 'Enviar (W)',
    body: `O byte <strong>W ${outputByte(state.draftConfig)}</strong> será gravado na EEPROM imediatamente, mas <strong>só valerá após reiniciar o Arduino</strong>. Não envie outros comandos até reiniciar. Mãos fora do aro durante o processo.`,
  });
  if (!ok) return;
  try {
    const resp = await serialRequest(`W ${outputByte(state.draftConfig)}`, vIntList(1));
    state.pwmSteps = parseInt(resp, 10);
    if (isDac) state.appliedConfig.dac = JSON.parse(JSON.stringify(state.draftConfig.dac));
    else state.appliedConfig.pwm = JSON.parse(JSON.stringify(state.draftConfig.pwm));
    addLog('WARN', 'FIRMWARE', `Saída ${isDac ? 'DAC' : 'PWM'} enviada e gravada (W ${outputByte(state.draftConfig)}). Reinício necessário.`);
    showToast('warning', `${isDac ? 'DAC' : 'PWM'} enviado`, 'Reinicie o Arduino (desconecte/reconecte o USB) para a nova configuração valer.');
    updateGlobalBars(); renderCurrentRoute();
  } catch (e) {
    showToast('danger', 'Falha ao enviar W', e.message);
  }
}

/* calibração manual de pedais / câmbio XY */
async function readPedalCal() {
  if (!state.connected) return;
  try {
    const line = await serialRequest('YR', vIntList(8));
    const vals = line.trim().split(/\s+/);
    'ABCDEFGH'.split('').forEach((L, i) => { const el = document.getElementById('pedal-' + L); if (el) el.value = vals[i]; });
    const out = document.getElementById('pedal-cal-readout');
    if (out) out.textContent = 'YR: ' + line.trim();
    addLog('INFO', 'CALIBRATION', 'Limites de pedais lidos (YR): ' + line.trim());
  } catch (e) { showToast('danger', 'Falha na leitura YR', e.message); }
}
async function applyPedalCal() {
  if (!state.connected) return;
  try {
    for (const L of 'ABCDEFGH') {
      const el = document.getElementById('pedal-' + L);
      if (el && el.value !== '') await serialRequest(`Y${L} ${Math.round(Number(el.value))}`, vIsOne);
    }
    showToast('success', 'Limites de pedais enviados', 'Comandos YA–YH aplicados ao firmware.');
    addLog('OK', 'CALIBRATION', 'Limites manuais de pedais enviados (YA–YH).');
  } catch (e) { showToast('danger', 'Falha ao enviar YA–YH', e.message); }
}
async function readShifterCal() {
  if (!state.connected) return;
  const out = document.getElementById('shifter-readout');
  try {
    const hg = await serialRequest('HG', vIntList(6));
    const hr = await serialRequest('HR', vIntList(2));
    const vals = hg.trim().split(/\s+/);
    'ABCDEF'.split('').forEach((L, i) => { const el = document.getElementById('shifter-' + L); if (el) el.value = vals[i]; });
    if (out) out.textContent = `HG: ${hg.trim()} • HR (X Y): ${hr.trim()}`;
    addLog('INFO', 'CALIBRATION', `Câmbio XY lido — HG: ${hg.trim()} | HR: ${hr.trim()}`);
  } catch (e) { showToast('danger', 'Falha na leitura HG/HR', e.message); }
}
async function applyShifterCal() {
  if (!state.connected) return;
  try {
    for (const L of 'ABCDEF') {
      const el = document.getElementById('shifter-' + L);
      if (el && el.value !== '') await serialRequest(`H${L} ${Math.round(Number(el.value))}`, vIsOne);
    }
    showToast('success', 'Limites do câmbio enviados', 'Comandos HA–HF aplicados ao firmware.');
    addLog('OK', 'CALIBRATION', 'Limites do câmbio XY enviados (HA–HF).');
  } catch (e) { showToast('danger', 'Falha ao enviar HA–HF', e.message); }
}

/* ---------------- edição de parâmetros ---------------- */
function handleSliderLive(path, rawVal) {
  const numInput = document.getElementById(`input-${path}`);
  if (numInput) numInput.value = rawVal;
}
function handleParamChange(path, rawVal, min, max) {
  let num = parseFloat(rawVal);
  if (isNaN(num)) num = min;
  num = Math.min(max, Math.max(min, num));
  if (['rotationAngle', 'cpr', 'brakePressure'].includes(path) || (S.byId[path] && S.byId[path].gain)) num = Math.round(num);
  state.draftConfig[path] = num;
  updateGlobalBars();
  renderCurrentRoute();
}
function toggleDesktopBit(key) {
  if (!state.connected) return;
  state.draftConfig.desktop[key] = !state.draftConfig.desktop[key];
  updateGlobalBars(); renderCurrentRoute();
}
function setFfbAxisIndex(v) {
  state.draftConfig.ffbAxisIndex = parseInt(v, 10);
  updateGlobalBars(); renderCurrentRoute();
}
function setPwmField(field, v) {
  const p = state.draftConfig.pwm;
  if (field === 'type') p.type = parseInt(v, 10);
  if (field === 'freqIndex') p.freqIndex = parseInt(v, 10);
  if (field === 'mode') {
    p.mode = parseInt(v, 10);
    if (p.mode === 3 && p.freqIndex < 4) p.freqIndex = 4; // RCM só aceita >= 500 Hz (índice 4+)
  }
  updateGlobalBars(); renderCurrentRoute();
}
function setDacField(field, v) {
  if (field === 'mode') state.draftConfig.dac.mode = parseInt(v, 10);
  if (field === 'enabled') state.draftConfig.dac.enabled = !!v;
  updateGlobalBars(); renderCurrentRoute();
}

/* ---------------- perfis ---------------- */
function syncTopbarSelect() {
  const sel = document.getElementById('topbar-profile-select');
  if (!sel) return;
  sel.innerHTML = Object.values(state.profiles).map(p =>
    `<option value="${p.id}" ${p.id === state.activeProfileId ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
}
function switchProfile(profileId) {
  const profile = state.profiles[profileId];
  if (!profile) return;
  state.activeProfileId = profileId;
  try { localStorage.setItem(LS_ACTIVE, profileId); } catch (e) {}
  state.draftConfig = JSON.parse(JSON.stringify(profile.config));
  const sel = document.getElementById('topbar-profile-select');
  if (sel) sel.value = profileId;
  addLog('INFO', 'PROFILE', `Perfil ativo alterado para "${profile.name}".`);
  updateGlobalBars(); renderCurrentRoute();
  showToast('success', 'Perfil carregado', state.connected
    ? `"${profile.name}" carregado nas edições — clique em Aplicar alterações para enviar ao volante.`
    : `"${profile.name}" carregado (local). Conecte o volante para aplicar.`);
}
function createNewProfile() {
  const id = 'custom_' + Date.now();
  const count = Object.keys(state.profiles).length + 1;
  state.profiles[id] = {
    id, name: `Perfil Personalizado #${count}`,
    description: 'Perfil criado a partir da configuração atual.',
    updatedAt: 'Agora',
    config: JSON.parse(JSON.stringify(state.draftConfig)),
  };
  saveProfiles(); syncTopbarSelect();
  showToast('success', 'Perfil criado', `"${state.profiles[id].name}" adicionado à lista.`);
  renderCurrentRoute();
}
function duplicateProfile(sourceId) {
  const src = state.profiles[sourceId];
  if (!src) return;
  const id = 'copy_' + Date.now();
  state.profiles[id] = {
    id, name: `${src.name} (Cópia)`, description: src.description,
    updatedAt: 'Agora', config: JSON.parse(JSON.stringify(src.config)),
  };
  saveProfiles(); syncTopbarSelect(); renderCurrentRoute();
  showToast('success', 'Perfil duplicado', `Cópia de "${src.name}" criada.`);
}
async function deleteProfile(profileId) {
  const p = state.profiles[profileId];
  if (!p || profileId === state.activeProfileId) return;
  const ok = await showConfirmModal({
    title: 'Excluir perfil', danger: true, confirmLabel: 'Excluir',
    body: `Excluir o perfil <strong>${esc(p.name)}</strong>? Esta ação não pode ser desfeita.`,
  });
  if (!ok) return;
  delete state.profiles[profileId];
  saveProfiles(); syncTopbarSelect(); renderCurrentRoute();
  showToast('success', 'Perfil excluído', `"${p.name}" removido.`);
}
function exportProfileJSON(profileId) {
  const p = state.profiles[profileId];
  if (!p) return;
  const payload = JSON.stringify({
    schemaVersion: '1.0',
    hardwareTarget: 'Arduino FFB Wheel fw-v250 (ATmega32U4)',
    profile: { name: p.name, description: p.description, config: p.config },
  }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `ffb-profile-${p.id}.json`; a.click();
  URL.revokeObjectURL(url);
  showToast('success', 'Perfil exportado', `Arquivo ffb-profile-${p.id}.json gerado.`);
}
function openImportModal() {
  const overlay = document.getElementById('modal-overlay');
  const box = document.getElementById('modal-box');
  overlay.classList.remove('hidden'); overlay.classList.add('flex');
  const sampleJson = JSON.stringify({
    schemaVersion: '1.0', name: 'Assetto Corsa Competizione — Monza',
    config: { rotationAngle: 480, generalGain: 82, minTorque: 1.5, damperGain: 40, frictionGain: 20 },
  }, null, 2);
  box.innerHTML = `
    <div class="flex items-center justify-between mb-3">
      <h3 class="text-[16px] font-bold">Importar e validar perfil JSON</h3>
      <button class="text-slate-400 hover:text-white" onclick="closeModal(false)"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <p class="text-[12px] mb-3" style="color: var(--text-secondary);">
      Cole o JSON (perfil exportado ou objeto com name + config). Os valores são validados contra os limites reais do
      firmware v250 (rotação 30–1800°, ganhos 0–200%, torque mínimo 0–20%). Chaves desconhecidas são apenas reportadas;
      valores fora da faixa são limitados e listados — nada sobrescreve o perfil ativo sem a sua confirmação aqui.
    </p>
    <textarea id="import-json-textarea" rows="8" class="ds-input mono-num w-full text-[12px] mb-3">${esc(sampleJson)}</textarea>
    <div id="import-validation-msg" class="mb-3"></div>
    <div class="flex justify-end gap-2">
      <button class="ds-btn ds-btn-secondary" onclick="closeModal(false)">Cancelar</button>
      <button class="ds-btn ds-btn-primary" onclick="validateAndImportProfile()">Validar e importar</button>
    </div>`;
  lucide.createIcons();
}
function validateAndImportProfile() {
  const raw = document.getElementById('import-json-textarea').value;
  const msgBox = document.getElementById('import-validation-msg');
  const showErr = html => { msgBox.innerHTML = html; };
  try {
    const parsed = JSON.parse(raw);
    const prof = (parsed && parsed.profile && typeof parsed.profile === 'object') ? parsed.profile : parsed;
    const cfgIn = (prof.config && typeof prof.config === 'object') ? prof.config : prof;
    if (!prof.name || typeof prof.name !== 'string') throw new Error('Campo obrigatório ausente: name.');
    const { config, errors, unknown } = S.validateConfig(cfgIn);
    const newId = 'imp_' + Date.now();
    state.profiles[newId] = {
      id: newId, name: prof.name,
      description: prof.description || 'Perfil importado e validado via JSON.',
      updatedAt: 'Importado agora', config,
    };
    saveProfiles(); syncTopbarSelect(); closeModal(false); renderCurrentRoute();
    let extra = '';
    if (errors.length) extra += ' Ajustes: ' + errors.join('; ') + '.';
    if (unknown.length) extra += ' Chaves ignoradas: ' + unknown.join(', ') + '.';
    showToast('success', 'Perfil importado', `"${prof.name}" importado e validado.${extra}`);
    addLog('OK', 'PROFILE', `Perfil "${prof.name}" importado${errors.length ? ' com ajustes: ' + errors.join('; ') : ''}.`);
  } catch (err) {
    showErr(`<div class="p-2.5 rounded-lg border text-[12px]" style="background: rgba(239, 98, 108, 0.12); border-color: rgba(239, 98, 108, 0.4); color: var(--danger);"><strong>Erro de validação:</strong> ${esc(err.message)}</div>`);
  }
}

/* ---------------- topbar / navegação ---------------- */
function updateGlobalBars() {
  const pending = hasPendingChanges();
  const bar = document.getElementById('pending-actions-bar');
  if (bar) {
    bar.classList.toggle('hidden', !pending);
    bar.classList.toggle('flex', pending);
  }
  const badge = document.getElementById('topbar-conn-badge');
  const side = document.getElementById('sidebar-conn-indicator');
  const rate = document.getElementById('sidebar-usb-rate');
  const btnText = document.getElementById('btn-toggle-conn-text');
  const chip = document.getElementById('topbar-device-chip');
  const banner = document.getElementById('disconnected-banner');
  if (chip) chip.textContent = `Arduino Leonardo/Micro • ${state.firmware.version || 'FW —'}`;
  const map = {
    connected: { cls: 'ds-badge badge-success', icon: 'usb', label: 'Conectado', side: 'Online', rate: 'FFB 500 Hz', btn: 'Desconectar' },
    connecting: { cls: 'ds-badge badge-warning', icon: 'loader-2', label: 'Conectando', side: 'Conectando', rate: '…', btn: 'Conectando…' },
    error: { cls: 'ds-badge badge-danger', icon: 'alert-triangle', label: 'Erro', side: 'Erro', rate: '—', btn: 'Conectar USB' },
    disconnected: { cls: 'ds-badge badge-danger', icon: 'unplug', label: 'Desconectado', side: 'Desconectado', rate: '—', btn: 'Conectar USB' },
  };
  const m = map[state.connState] || map.disconnected;
  if (badge) { badge.className = m.cls; badge.innerHTML = `<i data-lucide="${m.icon}" class="w-3.5 h-3.5"></i><span>${m.label}</span>`; }
  if (side) {
    const dot = state.connState === 'connected' ? 'var(--success)' : state.connState === 'connecting' ? 'var(--warning)' : 'var(--text-muted)';
    side.innerHTML = `<span class="w-2 h-2 rounded-full" style="background-color: ${dot};"></span><span class="text-[12px] font-medium" style="color: var(--text-primary);">${m.side}</span>`;
  }
  if (rate) rate.textContent = m.rate;
  if (btnText) btnText.textContent = m.btn;
  if (banner) banner.classList.toggle('hidden', state.connState === 'connected');
  lucide.createIcons();
}
function navigate(route) {
  if (!ROUTE_TITLES[route]) return;
  state.currentRoute = route;
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.route === route);
  });
  document.getElementById('topbar-page-title').textContent = ROUTE_TITLES[route];
  toggleMobileSidebar(false);
  renderCurrentRoute();
}
function toggleMobileSidebar(open) {
  const sidebar = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  sidebar.classList.toggle('-translate-x-full', !open);
  backdrop.classList.toggle('hidden', !open);
}
function renderCurrentRoute() {
  const container = document.getElementById('view-container');
  switch (state.currentRoute) {
    case 'overview': container.innerHTML = renderOverview(); break;
    case 'wheel': container.innerHTML = renderWheel(); break;
    case 'ffb': container.innerHTML = renderFFB(); break;
    case 'effects': container.innerHTML = renderEffects(); break;
    case 'calibration': container.innerHTML = renderCalibration(); break;
    case 'profiles': container.innerHTML = renderProfiles(); break;
    case 'diagnostics': container.innerHTML = renderDiagnostics(); break;
    case 'firmware': container.innerHTML = renderFirmware(); break;
    case 'settings': container.innerHTML = renderSettings(); break;
  }
  lucide.createIcons();
}

/* ---------------- telemetria: Gamepad HID + simulação ---------------- */
function manualWheelTest(val) {
  state.telemetry.manualTouched = true;
  state.telemetry.wheelAngle = parseFloat(val);
  state.telemetry.angleSource = 'simulation';
  updateLiveDom();
}
function toggleTelemetrySimulation() {
  state.telemetry.simSine = !state.telemetry.simSine;
  if (state.telemetry.simSine) { state.telemetry.manualTouched = true; }
  renderCurrentRoute();
}
function toggleAppSetting(key) {
  state.appSettings[key] = !state.appSettings[key];
  saveSettings();
  if (key === 'simulation' && state.appSettings.simulation) state.telemetry.manualTouched = true;
  renderCurrentRoute();
}
function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const p of pads) { if (p && p.axes && p.axes.length > 0) { gp = p; break; } }
  if (gp && gp.connected !== false) {
    const rot = state.draftConfig.rotationAngle || 1080;
    const ax = Math.max(-1, Math.min(1, gp.axes[0] || 0));
    state.telemetry.wheelAngle = ax * rot / 2;
    state.telemetry.angleSource = 'gamepad';
    return true;
  }
  return false;
}
let simPhase = 0;
function simStep() {
  const usingGamepad = pollGamepad();
  if (!usingGamepad && (state.telemetry.simSine || state.appSettings.simulation || state.telemetry.manualTouched)) {
    state.telemetry.angleSource = 'simulation';
    if (state.telemetry.simSine) {
      simPhase += 0.08;
      const maxSwing = Math.min(180, state.draftConfig.rotationAngle / 2);
      state.telemetry.wheelAngle = Math.sin(simPhase) * maxSwing * 0.65;
      const req = Math.round(Math.abs(Math.sin(simPhase * 1.4)) * 100);
      state.telemetry.requestedForce = req;
      state.telemetry.appliedForce = Math.min(100, Math.round(req * (state.draftConfig.generalGain / 100)));
      if (req > 95) state.telemetry.clippingCount += 1;
      state.telemetry.clippingHistory.shift();
      state.telemetry.clippingHistory.push(req);
    }
  } else if (!usingGamepad) {
    state.telemetry.angleSource = 'none';
  }
  updateLiveDom();
}
function updateLiveDom() {
  const angle = liveAngle();
  const rot = state.draftConfig.rotationAngle || 1080;
  const disp = document.getElementById('live-angle-display');
  const bar = document.getElementById('live-angle-bar');
  if (disp && bar) {
    const pct = angle === null ? 50 : Math.min(100, Math.max(0, ((angle + rot / 2) / rot) * 100));
    disp.textContent = angle === null ? '—' : angle.toFixed(1) + ' °';
    bar.style.left = `calc(${pct}% - 6px)`;
    bar.style.backgroundColor = angle === null ? 'var(--text-muted)' : 'var(--accent)';
  }
  const sim = state.telemetry.angleSource === 'simulation';
  const monitor = state.telemetry.monitorLast;
  const reqVal = document.getElementById('live-req-val');
  const appVal = document.getElementById('live-app-val');
  const reqBar = document.getElementById('live-req-bar');
  const appBar = document.getElementById('live-app-bar');
  const forceTxt = document.getElementById('live-force-text');
  if (reqVal && appVal && reqBar && appBar && forceTxt) {
    reqVal.textContent = sim ? state.telemetry.requestedForce + '%' : '—';
    appVal.textContent = sim ? state.telemetry.appliedForce + '%' : monitor ? monitor.pct + '%' : '—';
    reqBar.style.width = (sim ? state.telemetry.requestedForce : 0) + '%';
    appBar.style.width = (sim ? state.telemetry.appliedForce : monitor ? monitor.pct : 0) + '%';
    forceTxt.textContent = sim ? `${state.telemetry.requestedForce}% / ${state.telemetry.appliedForce}%` : monitor ? `— / ${monitor.pct}%` : '—';
  }
}

/* ---------------- exportar log ---------------- */
function exportLogsText() {
  const content = state.logs.map(l => `${l.time} [${l.level}] [${l.source}] ${l.msg}`).join('\n');
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'ffb-diagnostics-log.txt'; a.click();
  URL.revokeObjectURL(url);
  showToast('success', 'Log exportado', 'Arquivo ffb-diagnostics-log.txt baixado.');
}

/* ---------------- atualização de firmware (desktop Rust) ---------------- */
function flashManifest(board) {
  return (window.FFB_FIRMWARE_MANIFEST || []).filter(v => v.board === board);
}
function portCompatible(p) {
  const s = `${p.product || ''} ${p.name || ''}`;
  return p.vid === 0x2341 || p.vid === 0x1B4F || /leonardo|micro|promicro|arduino/i.test(s);
}
async function detectBoards() {
  if (!isTauriApp()) return;
  try {
    const ports = await window.__TAURI__.core.invoke('list_ports');
    state.flash.ports = (ports || []).map(p => ({ ...p, compatible: portCompatible(p) }));
    const current = state.flash.ports.find(p => p.compatible) || state.flash.ports[0];
    if (current && !state.flash.ports.some(p => p.name === state.flash.selectedPort)) {
      state.flash.selectedPort = current.name;
    }
    if (serial.port && serial.port.name) {
      const mine = state.flash.ports.find(p => p.name === serial.port.name);
      if (mine) state.flash.selectedPort = mine.name;
    }
    addLog('INFO', 'FIRMWARE_UPDATE', `Detecção de placas: ${state.flash.ports.length} porta(s) serial encontrada(s).`);
  } catch (e) {
    showToast('danger', 'Falha ao detectar placas', e.message || String(e));
  }
  renderCurrentRoute();
}
function _flashApplyFilter() {
  const list = flashFiltered();
  if (!list.some(v => v.file === state.flash.file)) state.flash.file = list[0] ? list[0].file : '';
}
function setFlashBoard(board) {
  state.flash.board = board;
  _flashApplyFilter();
  renderCurrentRoute();
}
function setFlashEncoder(kind) {
  flashFilters().encoder = kind;
  _flashApplyFilter();
  renderCurrentRoute();
}
function setFlashOutput(kind) {
  flashFilters().output = kind;
  _flashApplyFilter();
  renderCurrentRoute();
}
function toggleFlashFeat(feat) {
  const arr = flashFilters().feats;
  const i = arr.indexOf(feat);
  if (i >= 0) arr.splice(i, 1); else arr.push(feat);
  _flashApplyFilter();
  renderCurrentRoute();
}
function setFlashFile(file) { state.flash.file = file; renderCurrentRoute(); }
function setFlashPort(name) { state.flash.selectedPort = name; renderCurrentRoute(); }
function flashLogLine(stage, message) {
  const F = state.flash;
  F.stage = stage;
  F.log.push(message);
  if (F.log.length > 200) F.log.shift();
  if (state.currentRoute === 'firmware') renderCurrentRoute();
}
async function ensureFlashListener() {
  if (state.flash.listening || !isTauriApp()) return;
  state.flash.listening = true;
  await window.__TAURI__.event.listen('flash-progress', e => {
    const d = e.payload || {};
    flashLogLine(d.stage || '', String(d.message || ''));
  });
}
async function startFlashInstall() {
  const F = state.flash;
  if (!isTauriApp() || F.running || !F.selectedPort || !F.file) return;
  const entry = flashManifest(F.board).find(v => v.file === F.file);
  const ok = await showConfirmModal({
    title: 'Instalar firmware na placa',
    danger: true, confirmLabel: 'Gravar agora',
    body: `Destino: <strong>${esc(F.selectedPort)}</strong> (placa ${F.board === 'promicro' ? 'ProMicro' : 'Leonardo/Micro'}).<br>Imagem: <strong>${esc(F.file)}</strong>${entry && entry.options ? ' — opções: ' + esc(entry.options) : ''}.<br><br>O app vai fechar a conexão atual, entrar no modo bootloader, gravar com avrdude e verificar a versão. <strong>Mantenha as mãos fora do aro e não desconecte o USB.</strong>`,
  });
  if (!ok) return;
  F.running = true; F.done = false; F.error = ''; F.log = []; F.stage = 'detect';
  await ensureFlashListener();
  flashLogLine('detect', `Preparando instalação em ${F.selectedPort} (${F.file})…`);
  renderCurrentRoute();
  try {
    if (state.connState === 'connected') {
      state.connState = 'disconnected';
      await serialDisconnect();
      state.firmware.version = ''; state.firmware.options = new Set();
    }
    updateGlobalBars();
    await window.__TAURI__.core.invoke('flash_firmware', {
      portName: F.selectedPort, board: F.board, file: F.file,
    });
    F.stage = 'verify';
    flashLogLine('verify', 'Reconectando para verificar a versão instalada…');
    state.connState = 'connecting'; updateGlobalBars();
    await serialConnect(null);
    await queryVersion();
    await queryAll();
    state.draftConfig = JSON.parse(JSON.stringify(state.appliedConfig));
    state.connState = 'connected';
    F.done = true;
    addLog('OK', 'FIRMWARE_UPDATE', `Firmware ${F.file} gravado e verificado: ${state.firmware.version}.`);
    showToast('success', 'Firmware instalado', `Versão verificada no dispositivo: ${state.firmware.version}.`);
  } catch (e) {
    F.error = (e && e.message) ? e.message : String(e);
    addLog('ERR', 'FIRMWARE_UPDATE', 'Falha na instalação: ' + F.error);
    showToast('danger', 'Falha na instalação', F.error);
    state.connState = 'disconnected';
    await serialDisconnect().catch(() => {});
  }
  F.running = false;
  updateGlobalBars();
  renderCurrentRoute();
}

/* ---------------- inicialização ---------------- */
window.addEventListener('DOMContentLoaded', async () => {
  if (!state.flash.file) {
    const first = flashManifest(state.flash.board)[0];
    if (first) state.flash.file = first.file;
  }
  syncTopbarSelect();
  updateGlobalBars();
  renderCurrentRoute();
  addLog('INFO', 'APP', 'FFB Control Center iniciado (firmware v250, Serial CDC 115200).');
  setInterval(simStep, 100);
  if (state.appSettings.autoReconnect && (isTauriApp() || (navigator.serial && navigator.serial.getPorts))) {
    try {
      const ports = isTauriApp() ? [] : await navigator.serial.getPorts();
      if (isTauriApp() || ports.length) {
        state.connState = 'connecting'; updateGlobalBars();
        await serialConnect(isTauriApp() ? null : ports[0]);
        await queryVersion();
        await queryAll();
        state.draftConfig = JSON.parse(JSON.stringify(state.appliedConfig));
        state.connState = 'connected';
        addLog('OK', 'USB_CDC', 'Reconexão automática à porta serial já concedida.');
        showToast('success', 'Dispositivo conectado', 'Reconexão automática concluída.');
      }
    } catch (e) {
      state.connState = 'disconnected';
      addLog('WARN', 'USB_CDC', 'Reconexão automática não concluída: ' + e.message);
      await serialDisconnect().catch(() => {});
    }
    updateGlobalBars(); renderCurrentRoute();
  }
});
