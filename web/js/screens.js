/* ============================================================================
   Telas do FFB Control Center — layout idêntico ao exemplo (design.md),
   com parâmetros/limites reais do firmware fw-v250 (ver config-schema.js).
   ============================================================================ */
'use strict';
const S = window.FFB_SCHEMA;

/* ---------- helpers de componentes (padrão do exemplo/design.md §7) ---------- */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function fmt(v, p) {
  if (v === null || v === undefined || isNaN(v)) return '—';
  const n = Number(v);
  if (p && p.id === 'minTorque') return n.toFixed(1);
  if (p && p.id === 'cpr') return Math.round(n).toLocaleString('pt-BR');
  return (Math.round(n * 10) / 10).toString();
}

function getAppliedValue(path) {
  const v = state.appliedConfig ? state.appliedConfig[path] : undefined;
  return v;
}

function renderSliderField({ id, label, value, min, max, step = 1, unit = '', description, disabled = false, warningText = '', numOnly = false }) {
  const applied = getAppliedValue(id);
  const isModified = applied !== undefined && Math.abs(Number(value) - Number(applied)) > 0.0001;
  return `
    <div class="p-4 rounded-xl border transition-colors" style="background-color: var(--surface-2); border-color: ${isModified ? 'rgba(242, 184, 75, 0.45)' : 'var(--border-subtle)'};">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div class="flex items-center gap-2">
          <label for="input-${id}" class="text-[14px] font-semibold" style="color: var(--text-primary);">${label}</label>
          ${isModified ? `<span class="text-[11px] px-1.5 py-0.5 rounded font-medium" style="background: rgba(242, 184, 75, 0.14); color: var(--warning);">Editado</span>` : ''}
        </div>
        <div class="flex items-center gap-1.5">
          <input id="input-${id}" type="number" class="ds-input mono-num ${numOnly ? 'w-28' : 'w-20'} text-right font-semibold"
            value="${value}" min="${min}" max="${max}" step="${step}" ${disabled ? 'disabled' : ''}
            onchange="handleParamChange('${id}', this.value, ${min}, ${max})" />
          <span class="mono-num text-[12px] w-6" style="color: var(--text-secondary);">${unit}</span>
        </div>
      </div>
      ${numOnly ? '' : `
      <div class="my-2.5">
        <input id="slider-${id}" type="range" class="ds-slider" value="${value}" min="${min}" max="${max}" step="${step}"
          ${disabled ? 'disabled' : ''} oninput="handleSliderLive('${id}', this.value)"
          onchange="handleParamChange('${id}', this.value, ${min}, ${max})" aria-label="${label}" />
      </div>
      <div class="flex items-center justify-between text-[11px] mono-num mb-2" style="color: var(--text-muted);">
        <span>Mín: ${min}${unit}</span><span>Faixa do firmware</span><span>Máx: ${max}${unit}</span>
      </div>`}
      <p class="text-[12px] m-0" style="color: var(--text-secondary);">${description}</p>
      ${warningText ? `
        <div class="mt-2.5 flex items-center gap-2 text-[12px] px-2.5 py-1.5 rounded-lg border"
          style="background: rgba(242, 184, 75, 0.08); border-color: rgba(242, 184, 75, 0.3); color: var(--warning);">
          <i data-lucide="alert-triangle" class="w-3.5 h-3.5 flex-shrink-0"></i><span>${warningText}</span>
        </div>` : ''}
    </div>`;
}

function renderSwitchRow({ label, description, checked, disabled = false, onclick, badge = '' }) {
  return `
    <div class="p-4 rounded-xl border flex items-center justify-between gap-4" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
      <div>
        <div class="text-[14px] font-semibold" style="color: var(--text-primary);">${label}
          ${badge ? `<span class="text-[11px] px-1.5 py-0.5 rounded font-medium ml-1" style="background: var(--surface-3); color: var(--text-secondary);">${badge}</span>` : ''}
        </div>
        <p class="text-[12px] mt-0.5 m-0" style="color: var(--text-secondary);">${description}</p>
      </div>
      <button type="button" role="switch" class="ds-switch" aria-checked="${checked}" aria-disabled="${disabled}"
        aria-label="${label}" ${disabled ? 'disabled' : ''} onclick="${onclick}">
        <span class="ds-switch-thumb"></span>
      </button>
    </div>`;
}

function unsupportedNote(text) {
  return `
    <div class="flex items-start gap-2 text-[12px] px-3 py-2.5 rounded-lg border"
      style="background: rgba(109, 168, 245, 0.08); border-color: rgba(109, 168, 245, 0.3); color: var(--info);">
      <i data-lucide="info" class="w-4 h-4 flex-shrink-0 mt-0.5"></i><span>${text}</span>
    </div>`;
}

function encoderTypeLabel() {
  const o = state.firmware.options;
  if (o.has('w')) return o.has('u') ? 'AS5600 ×2 (magnético, via TCA9548A)' : 'AS5600 (magnético)';
  if (o.has('d')) return 'Entrada analógica (potenciômetro)';
  return o.has('z') ? 'Encoder óptico com Z-index' : 'Encoder óptico (quadratura)';
}
function encoderStateLabel() {
  if (state.encoderState === null || state.encoderState === undefined) return '—';
  return ['', 'Calibrado', 'Erro de calibração'][state.encoderState] || String(state.encoderState);
}
function encoderStateBadge() {
  const s = state.encoderState;
  if (s === 1) return '<span class="ds-badge badge-success"><span>Calibrado</span></span>';
  if (s === 2) return '<span class="ds-badge badge-danger"><span>Erro de calibração</span></span>';
  if (s === 0) return '<span class="ds-badge badge-warning"><span>Não calibrado</span></span>';
  return '<span class="ds-badge badge-neutral"><span>Sem leitura</span></span>';
}
function angleSourceLabel() {
  if (state.telemetry.angleSource === 'gamepad') return 'Gamepad HID (eixo do volante)';
  if (state.telemetry.angleSource === 'simulation') return 'Simulação local (sem hardware)';
  return 'Sem fonte — conecte o volante ou ative a simulação';
}
function liveAngle() {
  const src = state.telemetry.angleSource;
  if (src === 'gamepad' || src === 'simulation') return state.telemetry.wheelAngle;
  return null;
}

/* ================= TELA 1: VISÃO GERAL ================= */
function renderOverview() {
  const cfg = state.draftConfig;
  const profile = state.profiles[state.activeProfileId] || { name: '—', description: '' };
  const pending = hasPendingChanges();
  const halfAngle = cfg.rotationAngle / 2;
  const angle = liveAngle();
  const anglePct = angle === null ? 50 : Math.min(100, Math.max(0, ((angle + halfAngle) / cfg.rotationAngle) * 100));
  const sim = state.telemetry.angleSource === 'simulation';
  const monitor = state.telemetry.monitorLast;
  const forcedPct = sim ? state.telemetry.requestedForce : (monitor ? monitor.pct : null);
  const desktopCount = Object.values(cfg.desktop || {}).filter(Boolean).length;

  return `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 class="ds-section-title">Central de controle e estado do equipamento</h2>
          <p class="text-[13px]" style="color: var(--text-secondary);">Verifique a comunicação com o controlador, o perfil carregado e as leituras em tempo real do eixo.</p>
        </div>
        <div class="flex items-center gap-2">
          <button class="ds-btn ds-btn-secondary" onclick="navigate('calibration')" ${!state.connected ? 'disabled' : ''}>
            <i data-lucide="crosshair" class="w-4 h-4"></i><span>Iniciar calibração</span>
          </button>
          <button class="ds-btn ds-btn-primary" onclick="navigate('ffb')">
            <i data-lucide="sliders-horizontal" class="w-4 h-4"></i><span>Ajustar Force Feedback</span>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
        <div class="ds-card flex flex-col justify-between">
          <div>
            <div class="ds-card-header">
              <h3 class="ds-card-title flex items-center gap-2">
                <i data-lucide="cpu" class="w-4 h-4" style="color: var(--accent);"></i><span>Status do dispositivo</span>
              </h3>
              <span class="ds-badge ${state.connected ? 'badge-success' : 'badge-danger'}"><span>${state.connected ? 'Online' : 'Desconectado'}</span></span>
            </div>
            <div class="space-y-2.5 text-[13px]">
              <div class="flex justify-between py-1 border-b" style="border-color: var(--border-subtle);">
                <span style="color: var(--text-secondary);">Controlador</span>
                <span class="font-semibold mono-num" style="color: var(--text-primary);">ATmega32U4 (Leonardo/Micro)</span>
              </div>
              <div class="flex justify-between py-1 border-b" style="border-color: var(--border-subtle);">
                <span style="color: var(--text-secondary);">Firmware</span>
                <span class="mono-num" style="color: var(--text-primary);">${state.connected && state.firmware.version ? esc(state.firmware.version) : '—'}</span>
              </div>
              <div class="flex justify-between py-1 border-b" style="border-color: var(--border-subtle);">
                <span style="color: var(--text-secondary);">Taxa USB</span>
                <span class="mono-num" style="color: var(--text-primary);">${state.connected ? 'Serial CDC 115200 • FFB 500 Hz' : 'Sem sinal'}</span>
              </div>
              <div class="flex justify-between py-1">
                <span style="color: var(--text-secondary);">Encoder</span>
                <span class="mono-num" style="color: var(--text-primary);">${state.connected ? `${esc(encoderTypeLabel())} • CPR ${fmt(state.appliedConfig.cpr, S.byId.cpr)}` : '—'}</span>
              </div>
            </div>
          </div>
          <div class="mt-4 pt-3 border-t flex items-center justify-between text-[12px]" style="border-color: var(--border-subtle); color: var(--text-muted);">
            <span>Última leitura: ${state.connected ? esc(state.lastReadAt || 'agora mesmo') : 'interrompida'}</span>
            <button class="text-[12px] font-medium hover:underline" style="color: var(--accent);" onclick="navigate('diagnostics')">Ver diagnóstico</button>
          </div>
        </div>

        <div class="ds-card flex flex-col justify-between">
          <div>
            <div class="ds-card-header">
              <h3 class="ds-card-title flex items-center gap-2">
                <i data-lucide="folder-cog" class="w-4 h-4" style="color: var(--accent);"></i><span>Perfil ativo</span>
              </h3>
              <span class="ds-badge ${pending ? 'badge-warning' : 'badge-success'}"><span>${pending ? 'Não aplicado' : 'Aplicado'}</span></span>
            </div>
            <div class="text-[18px] font-bold mb-1.5" style="color: var(--text-primary);">${esc(profile.name)}</div>
            <p class="text-[13px] mb-4" style="color: var(--text-secondary);">${esc(profile.description || '')}</p>
          </div>
          <div class="pt-3 border-t flex items-center justify-between gap-2" style="border-color: var(--border-subtle);">
            <span class="text-[12px] mono-num" style="color: var(--text-muted);">Rotação: ${cfg.rotationAngle}°</span>
            <button class="ds-btn ds-btn-secondary py-1.5 px-3 text-[12px]" onclick="navigate('profiles')">Gerenciar perfis</button>
          </div>
        </div>

        <div class="ds-card flex flex-col justify-between">
          <div>
            <div class="ds-card-header">
              <h3 class="ds-card-title flex items-center gap-2">
                <i data-lucide="zap" class="w-4 h-4" style="color: var(--accent);"></i><span>Resumo FFB</span>
              </h3>
              <span class="ds-badge badge-info"><span>Torque controlado</span></span>
            </div>
            <div class="grid grid-cols-2 gap-3 mb-3">
              <div class="p-2.5 rounded-lg border" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
                <div class="text-[11px] uppercase tracking-wider" style="color: var(--text-muted);">Ganho geral</div>
                <div class="text-[22px] font-bold mono-num mt-0.5" style="color: var(--text-primary);">${cfg.generalGain} <span class="text-[13px] font-normal" style="color: var(--text-secondary);">%</span></div>
              </div>
              <div class="p-2.5 rounded-lg border" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
                <div class="text-[11px] uppercase tracking-wider" style="color: var(--text-muted);">Torque mínimo</div>
                <div class="text-[22px] font-bold mono-num mt-0.5" style="color: var(--text-primary);">${Number(cfg.minTorque).toFixed(1)} <span class="text-[13px] font-normal" style="color: var(--text-secondary);">%</span></div>
              </div>
            </div>
            <div class="flex justify-between text-[13px] py-1">
              <span style="color: var(--text-secondary);">Efeitos desktop ativos</span>
              <span class="mono-num font-semibold" style="color: var(--text-primary);">${desktopCount} / 5</span>
            </div>
            <div class="flex justify-between text-[13px] py-1">
              <span style="color: var(--text-secondary);">Passos PWM (resolução)</span>
              <span class="mono-num font-semibold" style="color: var(--text-primary);">${state.connected && state.pwmSteps !== null ? state.pwmSteps : '—'}</span>
            </div>
          </div>
          <div class="mt-3 pt-3 border-t flex items-center justify-between text-[12px]" style="border-color: var(--border-subtle);">
            <span style="color: var(--text-secondary);">Salvamento EEPROM:</span>
            ${state.firmware.options.has('p')
              ? '<span class="font-medium" style="color: var(--warning);">Indisponível (opção p)</span>'
              : '<span class="font-medium" style="color: var(--success);">Ativo no firmware</span>'}
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        <div class="ds-card lg:col-span-8">
          <div class="ds-card-header flex-wrap">
            <div>
              <h3 class="ds-card-title">Leituras ao vivo do eixo e resposta FFB</h3>
              <p class="text-[12px]" style="color: var(--text-secondary);">${esc(angleSourceLabel())}. ${sim ? 'Valores de força abaixo são simulados.' : ''}</p>
            </div>
            <div class="flex items-center gap-2">
              <button class="ds-btn ${state.telemetry.simSine ? 'ds-btn-primary' : 'ds-btn-secondary'} py-1.5 px-3 text-[12px]" onclick="toggleTelemetrySimulation()">
                <i data-lucide="${state.telemetry.simSine ? 'pause' : 'play'}" class="w-3.5 h-3.5"></i>
                <span>${state.telemetry.simSine ? 'Pausar sinal simulado' : 'Simular entrada de telemetria'}</span>
              </button>
            </div>
          </div>

          <div class="p-4 rounded-xl border mb-4" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
            <div class="flex items-baseline justify-between mb-2">
              <span class="text-[13px] font-medium" style="color: var(--text-secondary);">Posição angular do volante</span>
              <div class="mono-num text-[26px] font-bold" id="live-angle-display" style="color: var(--text-primary);">${angle !== null ? angle.toFixed(1) + ' °' : '—'}</div>
            </div>
            <div class="relative h-6 rounded-lg border overflow-hidden flex items-center" style="background-color: var(--bg-app); border-color: var(--border-subtle);">
              <div class="absolute top-0 bottom-0 left-1/2 w-[2px] z-10" style="background-color: var(--border-strong);" title="Centro 0°"></div>
              <div id="live-angle-bar" class="absolute top-1 bottom-1 w-3 rounded transition-all duration-75"
                style="left: calc(${anglePct}% - 6px); background-color: ${angle !== null ? 'var(--accent)' : 'var(--text-muted)'};"></div>
            </div>
            <div class="flex justify-between text-[11px] mono-num mt-1.5" style="color: var(--text-muted);">
              <span>-${halfAngle}°</span><span>0° (Centro)</span><span>+${halfAngle}°</span>
            </div>
            <div class="mt-3 pt-3 border-t flex items-center gap-3" style="border-color: var(--border-subtle);">
              <span class="text-[12px] whitespace-nowrap" style="color: var(--text-secondary);">Testar giro manual (simulação):</span>
              <input type="range" class="ds-slider" min="${-halfAngle}" max="${halfAngle}" step="0.5"
                value="${angle === null ? 0 : angle}" oninput="manualWheelTest(this.value)" />
              <button class="ds-btn ds-btn-ghost py-1 px-2 text-[12px]" onclick="manualWheelTest(0)">0°</button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="p-4 rounded-xl border" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
              <div class="flex justify-between text-[12px] mb-1.5">
                <span style="color: var(--text-secondary);">Força solicitada vs. aplicada</span>
                <span class="mono-num font-semibold" id="live-force-text" style="color: var(--text-primary);">
                  ${sim ? `${state.telemetry.requestedForce}% / ${state.telemetry.appliedForce}%` : monitor ? `— / ${monitor.pct}%` : '—'}
                </span>
              </div>
              <div class="space-y-2 mt-2">
                <div>
                  <div class="flex justify-between text-[11px] mb-1" style="color: var(--text-muted);">
                    <span>Solicitada (Simulador)${sim ? '' : ' — sem leitura'}</span>
                    <span class="mono-num" id="live-req-val">${sim ? state.telemetry.requestedForce + '%' : '—'}</span>
                  </div>
                  <div class="h-2 rounded-full overflow-hidden" style="background-color: var(--bg-app);">
                    <div id="live-req-bar" class="h-full transition-all duration-100" style="width: ${sim ? state.telemetry.requestedForce : 0}%; background-color: var(--info);"></div>
                  </div>
                </div>
                <div>
                  <div class="flex justify-between text-[11px] mb-1" style="color: var(--text-muted);">
                    <span>Aplicada (Monitor FFB serial)${sim ? ' (simulada)' : ''}</span>
                    <span class="mono-num" id="live-app-val">${sim ? state.telemetry.appliedForce + '%' : monitor ? monitor.pct + '%' : '—'}</span>
                  </div>
                  <div class="h-2 rounded-full overflow-hidden" style="background-color: var(--bg-app);">
                    <div id="live-app-bar" class="h-full transition-all duration-100" style="width: ${sim ? state.telemetry.appliedForce : monitor ? monitor.pct : 0}%; background-color: var(--accent);"></div>
                  </div>
                </div>
              </div>
              ${sim ? '<p class="text-[11px] mt-2 mb-0" style="color: var(--warning);">Simulação local — nenhum dado de força vem do hardware.</p>' : ''}
            </div>

            <div class="p-4 rounded-xl border flex flex-col justify-between" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
              <div class="flex items-center justify-between">
                <span class="text-[13px] font-medium" style="color: var(--text-secondary);">Saturação (Clipping)</span>
                <span id="live-clipping-badge" class="ds-badge ${sim && state.telemetry.requestedForce > 95 ? 'badge-warning' : 'badge-success'}">
                  <span>${sim ? (state.telemetry.requestedForce > 95 ? 'Saturação detectada' : 'Faixa linear') : 'Sem fonte de dados'}</span>
                </span>
              </div>
              <div class="my-2">
                <div class="mono-num text-[22px] font-bold" id="live-clipping-count" style="color: var(--text-primary);">
                  ${sim ? `${state.telemetry.clippingCount} <span class="text-[12px] font-normal" style="color: var(--text-secondary);">eventos na sessão</span>` : '—'}
                </div>
              </div>
              <p class="text-[11px] m-0" style="color: var(--text-muted);">
                ${sim ? 'Calculado sobre o sinal simulado comparado ao ganho geral configurado.' : 'O firmware v250 não fornece % de força solicitada via serial. Ative o Monitor FFB (tela Efeitos) para ver a força aplicada.'}
              </p>
            </div>
          </div>
        </div>

        <div class="ds-card lg:col-span-4 flex flex-col justify-between">
          <div>
            <div class="ds-card-header"><h3 class="ds-card-title">Ações rápidas</h3></div>
            <div class="space-y-2.5 mb-5">
              <button class="w-full ds-btn ds-btn-secondary justify-between py-2.5" onclick="navigate('wheel')">
                <span class="flex items-center gap-2"><i data-lucide="disc" class="w-4 h-4" style="color: var(--accent);"></i> Ângulo e centro do volante</span>
                <i data-lucide="chevron-right" class="w-4 h-4" style="color: var(--text-muted);"></i>
              </button>
              <button class="w-full ds-btn ds-btn-secondary justify-between py-2.5" onclick="navigate('effects')">
                <span class="flex items-center gap-2"><i data-lucide="waves" class="w-4 h-4" style="color: var(--accent);"></i> Ajustar efeitos (Damping / Friction)</span>
                <i data-lucide="chevron-right" class="w-4 h-4" style="color: var(--text-muted);"></i>
              </button>
              <button class="w-full ds-btn ds-btn-secondary justify-between py-2.5" onclick="navigate('diagnostics')">
                <span class="flex items-center gap-2"><i data-lucide="activity" class="w-4 h-4" style="color: var(--accent);"></i> Sensores e logs do sistema</span>
                <i data-lucide="chevron-right" class="w-4 h-4" style="color: var(--text-muted);"></i>
              </button>
            </div>
          </div>
          <div class="p-3.5 rounded-xl border" style="background-color: rgba(242, 184, 75, 0.07); border-color: rgba(242, 184, 75, 0.35);">
            <div class="flex items-center gap-2 text-[13px] font-semibold mb-1.5" style="color: var(--warning);">
              <i data-lucide="shield-alert" class="w-4 h-4"></i><span>Segurança operacional de torque</span>
            </div>
            <p class="text-[12px] m-0 leading-relaxed" style="color: var(--text-secondary);">
              Este equipamento aplica torque real. Mantenha mãos e cabos afastados dos raios do volante antes de iniciar testes de força ou calibração. Utilize sempre o botão físico de emergência em caso de anomalia.
            </p>
          </div>
        </div>
      </div>
    </div>`;
}

/* ================= TELA 2: VOLANTE ================= */
function renderWheel() {
  const cfg = state.draftConfig;
  const disabled = !state.connected;
  const presets = [360, 540, 900, 1080];
  const currentAngle = liveAngle();
  const hasZ = state.firmware.options.has('z');
  const pRot = S.byId.rotationAngle, pCpr = S.byId.cpr;

  return `
    <div class="space-y-6">
      <div>
        <h2 class="ds-section-title">Configuração física e eixo de direção</h2>
        <p class="text-[13px]" style="color: var(--text-secondary);">Defina o curso total de rotação, o ponto central de referência e o comportamento do eixo de entrada.</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-7 space-y-5">
          <div class="ds-card space-y-4">
            <div class="ds-card-header mb-0">
              <h3 class="ds-card-title">Ângulo de rotação</h3>
              <div class="flex items-center gap-1.5">
                ${presets.map(p => `
                  <button class="ds-btn ${cfg.rotationAngle === p ? 'ds-btn-primary' : 'ds-btn-secondary'} py-1 px-2.5 text-[12px] mono-num"
                    ${disabled ? 'disabled' : ''}
                    onclick="handleParamChange('rotationAngle', ${p}, ${pRot.min}, ${pRot.max})">${p}°</button>`).join('')}
              </div>
            </div>
            ${renderSliderField({
              id: 'rotationAngle', label: pRot.label, value: cfg.rotationAngle,
              min: pRot.min, max: pRot.max, step: pRot.step, unit: pRot.unit, disabled,
              description: 'Define o limite lógico em que o batente virtual atua. Valores menores tornam a direção mais direta (ex.: 360° para monopostos). Enviado pelo comando G.',
            })}
          </div>

          <div class="ds-card space-y-4">
            <h3 class="ds-card-title">Encoder e precisão central</h3>
            ${renderSliderField({
              id: 'cpr', label: pCpr.label, value: cfg.cpr,
              min: pCpr.min, max: pCpr.max, step: pCpr.step, unit: pCpr.unit, disabled, numOnly: true,
              description: pCpr.description + ' Enviado pelo comando O.',
            })}
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="p-3.5 rounded-xl border" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
                <div class="text-[12px]" style="color: var(--text-muted);">Tipo de encoder (informado pelo firmware)</div>
                <div class="text-[14px] font-semibold mt-1" style="color: var(--text-primary);">${state.connected ? esc(encoderTypeLabel()) : '—'}</div>
                <div class="flex items-center gap-2 mt-2"><span class="text-[12px]" style="color: var(--text-secondary);">Estado:</span>${encoderStateBadge()}</div>
                <p class="text-[11px] mt-2 mb-0" style="color: var(--text-muted);">0 = não calibrado / sem Z-index • 1 = calibrado • 2 = erro (comando S).</p>
              </div>
              <div class="p-3.5 rounded-xl border flex flex-col justify-between gap-3" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
                <div class="text-[12px]" style="color: var(--text-muted);">Ações do encoder</div>
                <div class="flex flex-col gap-2">
                  <button class="ds-btn ds-btn-secondary justify-center py-2 text-[12px]" ${disabled ? 'disabled' : ''} onclick="recalibrateEncoder()">
                    <i data-lucide="refresh-ccw" class="w-3.5 h-3.5" style="color: var(--accent);"></i><span>Recalibrar encoder (R)</span>
                  </button>
                  <button class="ds-btn ds-btn-secondary justify-center py-2 text-[12px]" ${disabled || !hasZ ? 'disabled' : ''} onclick="resetZIndex()" title="${hasZ ? 'Zera o offset do Z-index (Z)' : 'Disponível apenas em firmware com Z-index (opção z)'}">
                    <i data-lucide="rotate-ccw" class="w-3.5 h-3.5" style="color: var(--accent);"></i><span>Resetar offset Z-index (Z)</span>
                  </button>
                </div>
              </div>
            </div>
            ${!hasZ ? unsupportedNote('Sem Z-index: o reset de offset (comando Z) não se aplica a esta variante de firmware (opção z ausente).') : ''}
            ${unsupportedNote('Zona morta (deadzone) e inversão de eixo não são parâmetros do firmware v250 — por isso não são exibidos como controles. O sentido do eixo é definido pela montagem física do encoder.')}
          </div>
        </div>

        <div class="lg:col-span-5 space-y-5">
          <div class="ds-card">
            <div class="ds-card-header">
              <h3 class="ds-card-title">Centro do volante</h3>
              <span class="ds-badge badge-neutral mono-num">Encoder: ${esc(encoderStateLabel())}</span>
            </div>
            <div class="my-4 p-5 rounded-xl border flex flex-col items-center justify-center" style="background-color: var(--bg-app); border-color: var(--border-subtle);">
              <svg width="180" height="180" viewBox="0 0 180 180" aria-label="Representação angular do volante">
                <circle cx="90" cy="90" r="74" fill="none" stroke="#293746" stroke-width="10" />
                <line x1="90" y1="6" x2="90" y2="20" stroke="#748394" stroke-width="2" />
                <g transform="rotate(${currentAngle === null ? 0 : currentAngle}, 90, 90)">
                  <circle cx="90" cy="90" r="74" fill="none" stroke="#405164" stroke-width="2" stroke-dasharray="4 4" />
                  <line x1="20" y1="90" x2="160" y2="90" stroke="#293746" stroke-width="8" stroke-linecap="round" />
                  <line x1="90" y1="90" x2="90" y2="158" stroke="#293746" stroke-width="8" stroke-linecap="round" />
                  <rect x="86" y="11" width="8" height="12" rx="2" fill="#27C2D1" />
                  <circle cx="90" cy="90" r="20" fill="#141C26" stroke="#405164" stroke-width="2" />
                </g>
              </svg>
              <div class="mt-3 text-center">
                <div class="text-[11px] uppercase tracking-wider" style="color: var(--text-muted);">Leitura atual (${esc(angleSourceLabel())})</div>
                <div class="mono-num text-[28px] font-bold" style="color: var(--text-primary);">${currentAngle === null ? '—' : currentAngle.toFixed(1) + ' °'}</div>
              </div>
            </div>
            <div class="mb-4">
              <div class="flex justify-between text-[12px] mb-1" style="color: var(--text-secondary);">
                <span>Simular posição física</span>
                <span class="mono-num">${currentAngle === null ? '—' : currentAngle.toFixed(1) + '°'}</span>
              </div>
              <input type="range" class="ds-slider" min="${-cfg.rotationAngle / 2}" max="${cfg.rotationAngle / 2}" step="0.5"
                value="${currentAngle === null ? 0 : currentAngle}" oninput="manualWheelTest(this.value)" />
            </div>
            <button class="w-full ds-btn ds-btn-secondary py-2.5" ${disabled ? 'disabled' : ''} onclick="centerWheelNow()">
              <i data-lucide="locate-fixed" class="w-4 h-4" style="color: var(--accent);"></i>
              <span>Definir posição atual como centro (0°) — comando C</span>
            </button>
            <p class="text-[12px] mt-2.5 m-0" style="color: var(--text-muted);">
              Alinhe o aro fisicamente na horizontal antes de registrar o novo ponto zero no controlador (comando C, efeito imediato).
            </p>
          </div>
        </div>
      </div>
    </div>`;
}

/* ================= TELA 3: FORCE FEEDBACK ================= */
function renderFFB() {
  const cfg = state.draftConfig;
  const disabled = !state.connected;
  const pGain = S.byId.generalGain, pMin = S.byId.minTorque, pBrake = S.byId.brakePressure;
  const hasLoadCell = state.firmware.options.has('l');
  const hasDAC = state.firmware.options.has('g');
  const twoAxis = state.firmware.options.has('b');
  const sim = state.telemetry.angleSource === 'simulation';

  const brakeLabel = hasLoadCell ? pBrake.label : 'Balanceamento PWM esquerdo/direito (FFB balance)';
  const brakeDesc = hasLoadCell
    ? 'Fator de escala da célula de carga HX711 no eixo Y (freio). Valor 4 ≈ leitura 1:1 do ADC de 24 bits. Enviado pelo comando B.'
    : 'Compensa diferença de força entre os lados do motor: 128 = centro (100%/100%), 0 = 100%/50%, 255 = 50%/100%. Enviado pelo comando B.';

  const pwm = cfg.pwm || { type: 0, mode: 0, freqIndex: 3 };
  const freqLabels = pwm.mode === 3 ? S.PWM_FREQS_RCM : S.PWM_FREQS;
  const modeLabels = hasDAC ? [] : (twoAxis ? S.PWM_MODES_2CH : S.PWM_MODES);
  const dac = cfg.dac || { enabled: true, mode: 0 };

  return `
    <div class="space-y-6">
      <div>
        <h2 class="ds-section-title">Ajuste global de Force Feedback</h2>
        <p class="text-[13px]" style="color: var(--text-secondary);">Configure a intensidade de saída, o torque mínimo, os efeitos desktop e a saída PWM/DAC do controlador.</p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-7 space-y-4">
          ${renderSliderField({
            id: 'generalGain', label: pGain.label, value: cfg.generalGain,
            min: pGain.min, max: pGain.max, step: pGain.step, unit: pGain.unit, disabled,
            description: pGain.description + ' Enviado pelo comando FG (0–200%).',
          })}
          ${renderSliderField({
            id: 'minTorque', label: pMin.label, value: cfg.minTorque,
            min: pMin.min, max: pMin.max, step: pMin.step, unit: pMin.unit, disabled,
            description: 'Eleva sinais muito fracos para superar a inércia inicial do rotor. Internamente o firmware recebe FJ em unidades de 0,1% (0–200).',
          })}
          ${renderSliderField({
            id: 'brakePressure', label: brakeLabel, value: cfg.brakePressure,
            min: pBrake.min, max: pBrake.max, step: pBrake.step, unit: pBrake.unit, disabled,
            description: brakeDesc,
          })}

          <div class="ds-card space-y-3">
            <h3 class="ds-card-title">Efeitos desktop e monitor FFB</h3>
            <p class="text-[12px] m-0" style="color: var(--text-secondary);">Bits do byte de efeitos (comando E), aplicados junto às demais alterações. O Monitor FFB transmite o sinal de força pela serial em tempo real.</p>
            ${S.DESKTOP_BITS.map(d => renderSwitchRow({
              label: d.label, description: '', checked: !!(cfg.desktop && cfg.desktop[d.key]), disabled,
              onclick: `toggleDesktopBit('${d.key}')`,
            })).join('')}
            ${state.firmware.options.has('x') ? `
              <div class="p-4 rounded-xl border flex flex-wrap items-center justify-between gap-4" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
                <div>
                  <div class="text-[14px] font-semibold" style="color: var(--text-primary);">Eixo vinculado ao FFB (xFFB)</div>
                  <p class="text-[12px] mt-0.5 m-0" style="color: var(--text-secondary);">Escolhe qual eixo analógico é ligado ao eixo de force feedback (bits 5–7 do comando E).</p>
                </div>
                <select class="ds-input" ${disabled ? 'disabled' : ''} onchange="setFfbAxisIndex(this.value)" aria-label="Eixo vinculado ao FFB">
                  ${S.FFB_AXIS_OPTIONS.map((o, i) => `<option value="${i}" ${cfg.ffbAxisIndex === i ? 'selected' : ''}>${o}</option>`).join('')}
                </select>
              </div>` : unsupportedNote('A seleção do eixo vinculado ao FFB (xFFB) está disponível apenas em firmware com a opção x.')}
          </div>
        </div>

        <div class="lg:col-span-5 space-y-5">
          <div class="ds-card">
            <div class="ds-card-header">
              <h3 class="ds-card-title">Monitor de saturação (Clipping)</h3>
              <span class="ds-badge badge-neutral mono-num">${sim ? 'Simulação • 16 amostras' : 'Janela: 16 amostras'}</span>
            </div>
            <p class="text-[12px] mb-3" style="color: var(--text-secondary);">
              ${sim ? 'Barras acima da linha tracejada indicam momentos em que a força solicitada excedeu 85% (sinal simulado).'
                    : 'Histórico da força aplicada lida pelo Monitor FFB serial. Ative “Monitor FFB” ao lado para alimentar o gráfico.'}
            </p>
            <div class="relative h-32 p-3 rounded-xl border flex items-end gap-1.5" style="background-color: var(--bg-app); border-color: var(--border-subtle);">
              <div class="absolute left-0 right-0 border-t border-dashed pointer-events-none" style="top: 15%; border-color: var(--warning);"></div>
              ${(sim ? state.telemetry.clippingHistory : state.telemetry.monitorHistory).map(val => {
                const isClip = val >= 85;
                return `<div class="flex-1 rounded-t transition-all duration-150" style="height: ${Math.max(2, val)}%; background-color: ${isClip ? 'var(--warning)' : 'var(--accent)'}; opacity: ${sim || state.telemetry.monitorLast ? 0.9 : 0.3};" title="Pico: ${val}%"></div>`;
              }).join('')}
            </div>
            <div class="flex justify-between text-[11px] mono-num mt-2" style="color: var(--text-muted);">
              <span>0%</span><span style="color: var(--warning);">Limiar de saturação (85%)</span><span>100% da escala</span>
            </div>
          </div>

          <div class="ds-card space-y-4">
            <div class="ds-card-header">
              <h3 class="ds-card-title flex items-center gap-2">
                <i data-lucide="audio-waveform" class="w-4 h-4" style="color: var(--warning);"></i>
                <span>Saída ${hasDAC ? 'DAC MCP4725' : 'PWM do motor'}</span>
              </h3>
              <span class="ds-badge badge-neutral mono-num">Byte W: ${hasDAC ? S.dacByte({ dac }) : S.pwmByte({ pwm })}</span>
            </div>
            ${hasDAC ? `
              <p class="text-[12px] m-0" style="color: var(--text-secondary);">Firmware com DAC externo (opção g): modo analógico de 12 bits em vez de PWM digital.</p>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="text-[12px] font-semibold" style="color: var(--text-primary);" for="sel-dac-mode">Modo DAC</label>
                  <select id="sel-dac-mode" class="ds-input w-full mt-1" ${disabled ? 'disabled' : ''} onchange="setDacField('mode', this.value)">
                    ${(twoAxis ? S.DAC_MODES_2CH : S.DAC_MODES).map((m, i) => `<option value="${i}" ${dac.mode === i ? 'selected' : ''}>${m}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="text-[12px] font-semibold" style="color: var(--text-primary);" for="sel-dac-out">Saída</label>
                  <select id="sel-dac-out" class="ds-input w-full mt-1" ${disabled ? 'disabled' : ''} onchange="setDacField('enabled', this.value === '1')">
                    <option value="1" ${dac.enabled ? 'selected' : ''}>dac on</option>
                    <option value="0" ${!dac.enabled ? 'selected' : ''}>dac off</option>
                  </select>
                </div>
              </div>` : `
              <div class="grid grid-cols-3 gap-3">
                <div>
                  <label class="text-[12px] font-semibold" style="color: var(--text-primary);" for="sel-pwm-type">Tipo</label>
                  <select id="sel-pwm-type" class="ds-input w-full mt-1" ${disabled ? 'disabled' : ''} onchange="setPwmField('type', this.value)">
                    ${S.PWM_TYPES.map((m, i) => `<option value="${i}" ${pwm.type === i ? 'selected' : ''}>${m}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="text-[12px] font-semibold" style="color: var(--text-primary);" for="sel-pwm-mode">Modo</label>
                  <select id="sel-pwm-mode" class="ds-input w-full mt-1" ${disabled ? 'disabled' : ''} onchange="setPwmField('mode', this.value)">
                    ${modeLabels.map((m, i) => `<option value="${i}" ${pwm.mode === i ? 'selected' : ''}>${m}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="text-[12px] font-semibold" style="color: var(--text-primary);" for="sel-pwm-freq">Frequência</label>
                  <select id="sel-pwm-freq" class="ds-input w-full mt-1" ${disabled ? 'disabled' : ''} onchange="setPwmField('freqIndex', this.value)">
                    ${freqLabels.map((m, i) => `<option value="${i}" ${pwm.freqIndex === i ? 'selected' : ''}>${m}</option>`).join('')}
                  </select>
                </div>
              </div>
              <p class="text-[12px] m-0" style="color: var(--text-secondary);">
                Passos PWM atuais (resolução): <span class="mono-num font-semibold" style="color: var(--text-primary);">${state.connected && state.pwmSteps !== null ? state.pwmSteps : '—'}</span>
                ${pwm.mode === 3 ? ' No modo RCM, apenas frequências ≤ 500 Hz são válidas.' : ''}
              </p>`}
            <div class="flex items-start gap-2 text-[12px] px-3 py-2.5 rounded-lg border"
              style="background: rgba(242, 184, 75, 0.08); border-color: rgba(242, 184, 75, 0.3); color: var(--warning);">
              <i data-lucide="alert-triangle" class="w-4 h-4 flex-shrink-0 mt-0.5"></i>
              <span>Mudanças de PWM/DAC (comando W) são gravadas na EEPROM na hora, mas <strong>exigem reiniciar o Arduino</strong> para valer. Envie somente com o volante parado e mãos fora do aro.</span>
            </div>
            <button class="w-full ds-btn ds-btn-secondary py-2.5" ${disabled ? 'disabled' : ''} onclick="sendPwmConfigNow()">
              <i data-lucide="send" class="w-4 h-4" style="color: var(--accent);"></i>
              <span>Enviar configuração ${hasDAC ? 'DAC' : 'PWM'} agora (W)</span>
            </button>
          </div>
        </div>
      </div>
    </div>`;
}

/* ================= TELA 4: EFEITOS ================= */
function renderEffects() {
  const cfg = state.draftConfig;
  const disabled = !state.connected;
  return `
    <div class="space-y-6">
      <div>
        <h2 class="ds-section-title">Efeitos individuais de Force Feedback</h2>
        <p class="text-[13px]" style="color: var(--text-secondary);">Ajuste os ganhos dos efeitos sintetizados pelo firmware. Cada efeito atua em um comportamento físico distinto; ganho 0% desliga o efeito. Os efeitos desktop têm ainda um bit liga/desliga no comando E.</p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        ${S.EFFECTS.map(item => {
          const p = S.byId[item.param];
          const hasDesktop = !!item.desktopBit;
          const desktopOn = hasDesktop && cfg.desktop && cfg.desktop[item.desktopBit];
          return `
            <div class="ds-card flex flex-col justify-between space-y-4">
              <div>
                <div class="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <h3 class="ds-card-title">${item.title}</h3>
                    <span class="inline-block mt-1 text-[11px] px-2 py-0.5 rounded border" style="background-color: var(--surface-2); border-color: var(--border-subtle); color: var(--text-secondary);">${item.badge}</span>
                  </div>
                  ${hasDesktop ? `
                  <div class="flex items-center gap-2">
                    <span class="text-[12px] font-medium" style="color: ${desktopOn ? 'var(--accent)' : 'var(--text-muted)'};">${desktopOn ? 'Desktop ativo' : 'Desktop off'}</span>
                    <button type="button" role="switch" class="ds-switch" aria-checked="${desktopOn}" aria-disabled="${disabled}"
                      aria-label="Efeito desktop ${item.title}" ${disabled ? 'disabled' : ''} onclick="toggleDesktopBit('${item.desktopBit}')">
                      <span class="ds-switch-thumb"></span>
                    </button>
                  </div>` : `
                  <span class="text-[11px] px-2 py-0.5 rounded border mono-num" style="background-color: var(--surface-2); border-color: var(--border-subtle); color: var(--text-muted);">cmd ${p.cmd}</span>`}
                </div>
                <p class="text-[13px] mt-2 mb-0" style="color: var(--text-secondary);">${item.desc}</p>
              </div>
              <div>
                ${renderSliderField({
                  id: item.param, label: 'Intensidade do efeito', value: cfg[item.param],
                  min: p.min, max: p.max, step: p.step, unit: p.unit, disabled,
                  description: `Comando ${p.cmd} (${p.min}–${p.max}%).`,
                })}
              </div>
            </div>`;
        }).join('')}
      </div>
    </div>`;
}
