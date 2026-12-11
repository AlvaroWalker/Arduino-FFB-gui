/* Telas 5-8: Calibração, Perfis, Diagnóstico, Configurações (design.md §8). */
'use strict';

/* ================= TELA 5: CALIBRAÇÃO ================= */
function renderCalibration() {
  const cal = state.calibration;
  const steps = [
    { num: 1, label: 'Conexão e firmware' },
    { num: 2, label: 'Segurança física' },
    { num: 3, label: 'Captura do centro' },
    { num: 4, label: 'Limites de rotação' },
    { num: 5, label: 'Revisão e salvar' },
  ];
  const progressPct = ((cal.step - 1) / (steps.length - 1)) * 100;
  const angle = liveAngle();
  const hasZ = state.firmware.options.has('z');
  const hasShifter = state.firmware.options.has('f');
  const pedalAuto = state.firmware.options.has('a');
  const pedalMax = state.firmware.options.has('i') ? 4095 : state.firmware.options.has('s') ? 2047 : 1023;

  let stepBody = '';
  if (cal.step === 1) {
    stepBody = `
      <div class="space-y-4">
        <h3 class="text-[16px] font-semibold">Etapa 1: Verificação de comunicação e firmware</h3>
        <p class="text-[13px]" style="color: var(--text-secondary);">Confirme se o controlador responde corretamente antes de iniciar o procedimento de calibração do sensor angular.</p>
        <div class="p-4 rounded-xl border space-y-2 text-[13px]" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
          <div class="flex justify-between">
            <span style="color: var(--text-secondary);">Estado USB:</span>
            <span class="font-semibold" style="color: ${state.connected ? 'var(--success)' : 'var(--danger)'};">${state.connected ? 'Conectado (Serial CDC 115200)' : 'Desconectado'}</span>
          </div>
          <div class="flex justify-between">
            <span style="color: var(--text-secondary);">Versão do firmware:</span>
            <span class="mono-num">${state.connected && state.firmware.version ? esc(state.firmware.version) : '— (conecte para ler, comando V)'}</span>
          </div>
          <div class="flex justify-between items-center">
            <span style="color: var(--text-secondary);">Estado do encoder:</span>
            <span>${encoderStateBadge()} <span class="mono-num text-[12px]" style="color: var(--text-muted);">CPR ${state.connected ? fmt(state.appliedConfig.cpr, S.byId.cpr) : '—'}</span></span>
          </div>
        </div>
      </div>`;
  } else if (cal.step === 2) {
    stepBody = `
      <div class="space-y-4">
        <h3 class="text-[16px] font-semibold">Etapa 2: Verificação de segurança e área livre</h3>
        <p class="text-[13px]" style="color: var(--text-secondary);">Durante a captura do centro você gira o volante manualmente. ${hasZ ? 'A recalibração completa (R) busca o pulso Z-index automaticamente.' : 'Atenção: sem Z-index, a recalibração completa (R) gira o volante até o batente mecânico — só use com batentes instalados.'}</p>
        <div class="space-y-3">
          <label class="flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
            <input type="checkbox" class="mt-0.5 accent-[#27C2D1]" ${cal.areaChecked ? 'checked' : ''} onchange="state.calibration.areaChecked = this.checked; renderCurrentRoute();" />
            <span class="text-[13px]">Verifiquei que não há cabos enrolados no eixo e que o volante pode girar livremente até os batentes.</span>
          </label>
          <label class="flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
            <input type="checkbox" class="mt-0.5 accent-[#27C2D1]" ${cal.torqueSafeChecked ? 'checked' : ''} onchange="state.calibration.torqueSafeChecked = this.checked; renderCurrentRoute();" />
            <span class="text-[13px]">Confirmo que consigo segurar o volante com firmeza caso haja movimento inesperado durante a calibração.</span>
          </label>
        </div>
      </div>`;
  } else if (cal.step === 3) {
    stepBody = `
      <div class="space-y-4">
        <h3 class="text-[16px] font-semibold">Etapa 3: Captura do centro físico (0.0°)</h3>
        <p class="text-[13px]" style="color: var(--text-secondary);">Posicione o volante exatamente reto e clique em capturar centro. Isso envia o comando C ao firmware (efeito imediato na posição atual).</p>
        <div class="p-4 rounded-xl border flex flex-wrap items-center justify-between gap-4" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
          <div>
            <div class="text-[12px]" style="color: var(--text-muted);">Leitura angular atual (${esc(angleSourceLabel())})</div>
            <div class="mono-num text-[24px] font-bold">${angle === null ? '—' : angle.toFixed(1) + ' °'}</div>
          </div>
          <button class="ds-btn ds-btn-secondary" ${state.connected ? '' : 'disabled'} onclick="captureCenter()">
            <i data-lucide="locate-fixed" class="w-4 h-4" style="color: var(--accent);"></i>
            <span>${cal.centerCaptured ? 'Centro capturado (comando C enviado)' : 'Capturar centro agora'}</span>
          </button>
        </div>
      </div>`;
  } else if (cal.step === 4) {
    stepBody = `
      <div class="space-y-4">
        <h3 class="text-[16px] font-semibold">Etapa 4: Verificação dos limites de rotação</h3>
        <p class="text-[13px]" style="color: var(--text-secondary);">Gire suavemente o volante até o limite esquerdo e direito configurados (${state.draftConfig.rotationAngle}°) para validar a simetria do sensor. O curso é definido pelo comando G (30° a 1800°).</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="p-4 rounded-xl border" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
            <div class="text-[12px]" style="color: var(--text-muted);">Batente Esquerdo Registrado</div>
            <div class="mono-num text-[22px] font-bold mt-1" style="color: var(--text-primary);">${(-state.draftConfig.rotationAngle / 2).toFixed(1)} °</div>
          </div>
          <div class="p-4 rounded-xl border" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
            <div class="text-[12px]" style="color: var(--text-muted);">Batente Direito Registrado</div>
            <div class="mono-num text-[22px] font-bold mt-1" style="color: var(--text-primary);">+${(state.draftConfig.rotationAngle / 2).toFixed(1)} °</div>
          </div>
        </div>
        <button class="ds-btn ds-btn-secondary" onclick="state.calibration.limitsCaptured = true; renderCurrentRoute();">
          <i data-lucide="check-circle" class="w-4 h-4" style="color: var(--success);"></i>
          <span>${cal.limitsCaptured ? 'Limites validados com sucesso' : 'Confirmar leitura dos batentes'}</span>
        </button>
      </div>`;
  } else if (cal.step === 5) {
    stepBody = `
      <div class="space-y-4">
        <h3 class="text-[16px] font-semibold">Etapa 5: Revisão e gravação na EEPROM</h3>
        <p class="text-[13px]" style="color: var(--text-secondary);">Revise os valores antes de gravar permanentemente na EEPROM do Arduino (comando A). ${state.firmware.options.has('p') ? 'Este firmware não tem EEPROM (opção p): os valores voltam ao padrão a cada boot.' : ''}</p>
        <div class="p-4 rounded-xl border space-y-2 text-[13px]" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
          <div class="flex justify-between"><span style="color: var(--text-secondary);">Centro capturado:</span><span class="mono-num font-semibold" style="color: var(--success);">${cal.centerCaptured ? 'Sim (comando C)' : 'Não capturado'}</span></div>
          <div class="flex justify-between"><span style="color: var(--text-secondary);">Curso total configurado:</span><span class="mono-num font-semibold">${state.draftConfig.rotationAngle} °</span></div>
          <div class="flex justify-between"><span style="color: var(--text-secondary);">Estado do encoder:</span><span>${encoderStateLabel()}</span></div>
          <div class="flex justify-between"><span style="color: var(--text-secondary);">Alterações pendentes de aplicação:</span><span class="mono-num font-semibold">${hasPendingChanges() ? 'Sim — use “Aplicar alterações”' : 'Nenhuma'}</span></div>
        </div>
      </div>`;
  }

  const canProceed =
    (cal.step === 1 && state.connected) ||
    (cal.step === 2 && cal.areaChecked && cal.torqueSafeChecked) ||
    (cal.step === 3 && cal.centerCaptured) ||
    (cal.step === 4 && cal.limitsCaptured) ||
    (cal.step === 5);

  return `
    <div class="space-y-6">
      <div>
        <h2 class="ds-section-title">Assistente de calibração do hardware</h2>
        <p class="text-[13px]" style="color: var(--text-secondary);">Procedimento guiado em etapas para alinhamento do sensor angular e validação mecânica.</p>
      </div>

      <div class="ds-card space-y-6 max-w-4xl">
        <div>
          <div class="flex items-center justify-between text-[12px] mb-2">
            <span class="font-semibold" style="color: var(--text-primary);">Etapa ${cal.step} de ${steps.length}</span>
            <span class="mono-num" style="color: var(--text-secondary);">${Math.round(progressPct)}% concluído</span>
          </div>
          <div class="h-2 rounded-full overflow-hidden mb-4" style="background-color: var(--surface-3);">
            <div class="h-full transition-all duration-200" style="width: ${progressPct}%; background-color: var(--accent);"></div>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
            ${steps.map(s => {
              const isCurrent = s.num === cal.step;
              const isDone = s.num < cal.step;
              return `
                <div class="p-2 rounded-lg border text-[12px] flex items-center gap-2"
                  style="background-color: ${isCurrent ? 'var(--surface-3)' : 'var(--surface-2)'}; border-color: ${isCurrent ? 'var(--accent)' : 'var(--border-subtle)'};">
                  <span class="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold mono-num flex-shrink-0"
                    style="background-color: ${isDone ? 'var(--success)' : isCurrent ? 'var(--accent)' : 'var(--surface-1)'}; color: ${isDone || isCurrent ? '#061317' : 'var(--text-secondary)'};">${s.num}</span>
                  <span class="truncate" style="color: ${isCurrent ? 'var(--text-primary)' : 'var(--text-secondary)'};">${s.label}</span>
                </div>`;
            }).join('')}
          </div>
        </div>

        <div class="pt-4 border-t" style="border-color: var(--border-subtle);">${stepBody}</div>

        <div class="pt-4 border-t flex items-center justify-between" style="border-color: var(--border-subtle);">
          <button class="ds-btn ds-btn-secondary" ${cal.step === 1 ? 'disabled' : ''} onclick="state.calibration.step--; renderCurrentRoute();">
            <i data-lucide="arrow-left" class="w-4 h-4"></i><span>Voltar</span>
          </button>
          ${cal.step < 5 ? `
            <button class="ds-btn ds-btn-primary" ${!canProceed ? 'disabled' : ''} onclick="state.calibration.step++; renderCurrentRoute();">
              <span>Avançar</span><i data-lucide="arrow-right" class="w-4 h-4"></i>
            </button>` : `
            <button class="ds-btn ds-btn-primary" ${state.connected && !state.firmware.options.has('p') ? '' : 'disabled'} onclick="finishCalibration()">
              <i data-lucide="save" class="w-4 h-4"></i><span>Salvar calibração no firmware (A)</span>
            </button>`}
        </div>
      </div>

      <div class="ds-card space-y-4 max-w-4xl">
        <div class="ds-card-header">
          <h3 class="ds-card-title">Pedais</h3>
          <span class="ds-badge badge-neutral">${pedalAuto ? 'Autocalibração (opção a)' : 'Calibração manual YA–YH'}</span>
        </div>
        <p class="text-[12px] m-0" style="color: var(--text-secondary);">Recalibra os eixos analógicos dos pedais (comando P). Com célula de carga, o fator do freio (comando B) não é afetado. ${pedalAuto ? 'Nesta variante a calibração é automática ao pisar nos pedais.' : `Limites manuais por eixo (0–${pedalMax} conforme a variante) — faixas: freio (YA/YB), acelerador (YC/YD), embreagem (YE/YF), freio de mão (YG/YH).`}</p>
        <div class="flex flex-wrap gap-2">
          <button class="ds-btn ds-btn-secondary py-2" ${state.connected ? '' : 'disabled'} onclick="recalibratePedals()">
            <i data-lucide="refresh-ccw" class="w-4 h-4" style="color: var(--accent);"></i><span>Recalibrar pedais (P)</span>
          </button>
          ${pedalAuto ? '' : `<button class="ds-btn ds-btn-ghost py-2" ${state.connected ? '' : 'disabled'} onclick="readPedalCal()">
            <i data-lucide="search" class="w-4 h-4"></i><span>Ler limites atuais (YR)</span>
          </button>
          <span id="pedal-cal-readout" class="mono-num text-[12px] self-center" style="color: var(--text-muted);"></span>`}
        </div>
        ${pedalAuto ? '' : `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          ${['Freio mín (YA)','Freio máx (YB)','Acelerador mín (YC)','Acelerador máx (YD)','Embreagem mín (YE)','Embreagem máx (YF)','Freio de mão mín (YG)','Freio de mão máx (YH)'].map((lb, i) => `
            <div>
              <label class="text-[12px] font-semibold" style="color: var(--text-primary);" for="pedal-${'ABCDEFGH'[i]}">${lb}</label>
              <input id="pedal-${'ABCDEFGH'[i]}" type="number" class="ds-input mono-num w-full mt-1" min="0" max="${pedalMax}" step="1"
                ${state.connected ? '' : 'disabled'} placeholder="0–${pedalMax}" />
            </div>`).join('')}
        </div>
        <button class="ds-btn ds-btn-secondary py-2" ${state.connected ? '' : 'disabled'} onclick="applyPedalCal()">
          <i data-lucide="send" class="w-4 h-4" style="color: var(--accent);"></i><span>Enviar limites de pedais (YA–YH preenchidos)</span>
        </button>`}
      </div>

      ${hasShifter ? `
      <div class="ds-card space-y-4 max-w-4xl">
        <div class="ds-card-header">
          <h3 class="ds-card-title">Câmbio H analógico XY</h3>
          <span class="ds-badge badge-neutral">opção f</span>
        </div>
        <p class="text-[12px] m-0" style="color: var(--text-secondary);">Limites X entre marchas (HA/HB/HC), limites Y (HD/HE) e byte de configuração (HF: marcha ré invertida, 8 marchas, inversões X/Y).</p>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
          ${['HA (X 1-2/3-4)','HB (X 3-4/5-6)','HC (X 5-6/7-8)','HD (Y marchas ímpar)','HE (Y neutro/par)','HF (config byte)'].map((lb, i) => `
            <div>
              <label class="text-[12px] font-semibold" style="color: var(--text-primary);" for="shifter-${'ABCDEF'[i]}">${lb}</label>
              <input id="shifter-${'ABCDEF'[i]}" type="number" class="ds-input mono-num w-full mt-1" min="${i === 5 ? 0 : 0}" max="${i === 5 ? 255 : 1023}" step="1"
                ${state.connected ? '' : 'disabled'} placeholder="${i === 5 ? '0–255' : '0–1023'}" />
            </div>`).join('')}
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button class="ds-btn ds-btn-secondary py-2" ${state.connected ? '' : 'disabled'} onclick="applyShifterCal()">
            <i data-lucide="send" class="w-4 h-4" style="color: var(--accent);"></i><span>Enviar limites preenchidos (HA–HF)</span>
          </button>
          <button class="ds-btn ds-btn-ghost py-2" ${state.connected ? '' : 'disabled'} onclick="readShifterCal()">
            <i data-lucide="search" class="w-4 h-4"></i><span>Ler config + posição (HG/HR)</span>
          </button>
          <span id="shifter-readout" class="mono-num text-[12px]" style="color: var(--text-muted);"></span>
        </div>
      </div>` : `
      <div class="ds-card max-w-4xl">
        ${unsupportedNote('Câmbio H XY analógico não está nesta variante de firmware (opção f ausente) — os comandos HA–HR não são enviados.')}
      </div>`}
    </div>`;
}

/* ================= TELA 6: PERFIS ================= */
function renderProfiles() {
  const list = Object.values(state.profiles);
  return `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 class="ds-section-title">Gerenciamento de perfis de simulação</h2>
          <p class="text-[13px]" style="color: var(--text-secondary);">Alterne, duplique, exporte ou importe perfis validados conforme os limites do firmware conectado. Perfis ficam salvos neste navegador (localStorage).</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button class="ds-btn ds-btn-secondary" onclick="createNewProfile()">
            <i data-lucide="plus" class="w-4 h-4"></i><span>Novo perfil</span>
          </button>
          <button class="ds-btn ds-btn-secondary" onclick="openImportModal()">
            <i data-lucide="upload" class="w-4 h-4"></i><span>Importar JSON</span>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        ${list.map(p => {
          const isActive = p.id === state.activeProfileId;
          return `
            <div class="ds-card flex flex-col justify-between" style="border-color: ${isActive ? 'var(--accent)' : 'var(--border-subtle)'};">
              <div>
                <div class="flex items-start justify-between gap-2 mb-2">
                  <h3 class="ds-card-title">${esc(p.name)}</h3>
                  ${isActive ? `<span class="ds-badge badge-info">Ativo</span>` : ''}
                </div>
                <p class="text-[13px] mb-1" style="color: var(--text-secondary);">${esc(p.description || '')}</p>
                <p class="text-[11px] mono-num mb-4" style="color: var(--text-muted);">Atualizado: ${esc(p.updatedAt || '')}</p>
                <div class="p-3 rounded-lg border grid grid-cols-3 gap-2 text-center mb-4" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
                  <div>
                    <div class="text-[11px]" style="color: var(--text-muted);">Rotação</div>
                    <div class="mono-num text-[13px] font-semibold">${p.config.rotationAngle}°</div>
                  </div>
                  <div>
                    <div class="text-[11px]" style="color: var(--text-muted);">Ganho geral</div>
                    <div class="mono-num text-[13px] font-semibold">${p.config.generalGain}%</div>
                  </div>
                  <div>
                    <div class="text-[11px]" style="color: var(--text-muted);">Torque mín.</div>
                    <div class="mono-num text-[13px] font-semibold">${Number(p.config.minTorque).toFixed(1)}%</div>
                  </div>
                </div>
              </div>
              <div class="pt-3 border-t flex flex-wrap items-center justify-between gap-2" style="border-color: var(--border-subtle);">
                <div class="flex items-center gap-1">
                  <button class="ds-btn ds-btn-ghost py-1 px-2 text-[12px]" onclick="duplicateProfile('${p.id}')" title="Duplicar perfil">
                    <i data-lucide="copy" class="w-3.5 h-3.5"></i><span>Duplicar</span>
                  </button>
                  <button class="ds-btn ds-btn-ghost py-1 px-2 text-[12px]" onclick="exportProfileJSON('${p.id}')" title="Exportar JSON">
                    <i data-lucide="download" class="w-3.5 h-3.5"></i><span>Exportar</span>
                  </button>
                  ${!isActive ? `<button class="ds-btn ds-btn-ghost py-1 px-2 text-[12px]" style="color: var(--danger);" onclick="deleteProfile('${p.id}')" title="Excluir perfil">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i><span>Excluir</span>
                  </button>` : ''}
                </div>
                ${!isActive ? `
                  <button class="ds-btn ds-btn-primary py-1.5 px-3 text-[12px]" onclick="switchProfile('${p.id}')">Ativar</button>` : `
                  <span class="text-[12px] mono-num" style="color: var(--text-muted);">Carregado</span>`}
              </div>
            </div>`;
        }).join('')}
      </div>
    </div>`;
}

/* ================= TELA 7: DIAGNÓSTICO ================= */
function renderDiagnostics() {
  const filteredLogs = state.logFilter === 'ALL' ? state.logs : state.logs.filter(l => l.level === state.logFilter);
  const cfg = state.appliedConfig;
  const rows = S.PARAMS.map(p => ({ p, v: cfg[p.id] }));
  const opts = [...state.firmware.options].sort();
  return `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 class="ds-section-title">Diagnóstico de hardware e telemetria interna</h2>
          <p class="text-[13px]" style="color: var(--text-secondary);">Inspeção dos valores realmente fornecidos pelo firmware (comandos V, S e U), com identificação de origem.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-[11px]">
          <span class="origin-tag origin-measured">[Valor medido]</span>
          <span class="origin-tag origin-calculated">[Valor calculado]</span>
          <span class="origin-tag origin-configured">[Valor configurado]</span>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
        <div class="ds-card space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-[13px] font-semibold">Encoder (${state.connected ? esc(encoderTypeLabel()) : '—'})</span>
            <span class="origin-tag origin-measured">[Valor medido]</span>
          </div>
          <div class="mono-num text-[26px] font-bold" style="color: var(--text-primary);">
            ${state.connected ? fmt(cfg.cpr, S.byId.cpr) : '—'} <span class="text-[13px] font-normal" style="color: var(--text-secondary);">CPR</span>
          </div>
          <div class="flex items-center gap-2">${encoderStateBadge()}<span class="text-[12px] mono-num" style="color: var(--text-muted);">comando S</span></div>
          <p class="text-[12px] m-0" style="color: var(--text-muted);">Posição ao vivo via Gamepad HID: ${esc(angleSourceLabel())}.</p>
        </div>

        <div class="ds-card space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-[13px] font-semibold">Saída ${state.firmware.options.has('g') ? 'DAC' : 'PWM'}</span>
            <span class="origin-tag origin-configured">[Valor configurado]</span>
          </div>
          <div class="mono-num text-[26px] font-bold" style="color: var(--text-primary);">
            ${state.connected && state.pwmSteps !== null ? state.pwmSteps : '—'} <span class="text-[13px] font-normal" style="color: var(--text-secondary);">passos</span>
          </div>
          <p class="text-[12px] m-0" style="color: var(--text-muted);">Resolução retornada na leitura U (campo 14). Byte de configuração atual: <span class="mono-num">${state.connected ? (state.firmware.options.has('g') ? S.dacByte(cfg) : S.pwmByte(cfg)) : '—'}</span>.</p>
        </div>

        <div class="ds-card space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-[13px] font-semibold">Firmware</span>
            <span class="origin-tag origin-measured">[Valor medido]</span>
          </div>
          <div class="mono-num text-[22px] font-bold" style="color: var(--text-primary);">
            ${state.connected && state.firmware.version ? esc(state.firmware.version) : '—'}
          </div>
          <p class="text-[12px] m-0" style="color: var(--text-muted);">
            ${state.connected && opts.length ? 'Opções detectadas: ' + opts.map(o => `<span class="mono-num">${o}</span> ${esc(S.OPTION_LETTERS[o] || '')}`).join(' • ') : 'Conecte o volante para ler a versão (comando V) e as opções da variante.'}
          </p>
        </div>
      </div>

      <div class="ds-card">
        <div class="ds-card-header">
          <h3 class="ds-card-title">Valores configurados no dispositivo</h3>
          <span class="ds-badge ${state.appliedFromDevice ? 'badge-success' : 'badge-warning'}"><span>${state.appliedFromDevice ? 'Lido via comando U' : 'Padrões de fábrica (não lidos)'}</span></span>
        </div>
        <div class="rounded-xl border overflow-hidden" style="background-color: var(--bg-app); border-color: var(--border-subtle);">
          <div class="max-h-80 overflow-y-auto">
            <table class="w-full text-[12px]">
              <thead><tr style="color: var(--text-muted);">
                <th class="text-left px-3.5 py-2 font-semibold">Parâmetro</th>
                <th class="text-right px-3.5 py-2 font-semibold">Valor aplicado</th>
                <th class="text-left px-3.5 py-2 font-semibold">Unidade</th>
                <th class="text-left px-3.5 py-2 font-semibold">Origem</th>
              </tr></thead>
              <tbody>
                ${rows.map(({ p, v }) => `
                  <tr class="border-t" style="border-color: var(--border-subtle);">
                    <td class="px-3.5 py-2" style="color: var(--text-primary);">${p.label} <span class="mono-num" style="color: var(--text-muted);">(${p.cmd})</span></td>
                    <td class="px-3.5 py-2 text-right mono-num font-semibold" style="color: var(--text-primary);">${state.connected || state.appliedFromDevice ? fmt(v, p) : '—'}</td>
                    <td class="px-3.5 py-2 mono-num" style="color: var(--text-secondary);">${p.unit || '—'}</td>
                    <td class="px-3.5 py-2"><span class="origin-tag origin-configured">[Valor configurado]</span></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <p class="text-[11px] mt-2 mb-0" style="color: var(--text-muted);">Temperatura, corrente e tensão não são medidas por este firmware — por isso não são exibidas (design.md §8.7).</p>
      </div>

      <div class="ds-card">
        <div class="ds-card-header flex-wrap">
          <div>
            <h3 class="ds-card-title">Log de eventos do controlador</h3>
            <p class="text-[12px]" style="color: var(--text-secondary);">Registro cronológico de conexão, comandos e alertas desta sessão.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <select class="ds-input text-[12px]" onchange="state.logFilter = this.value; renderCurrentRoute();" aria-label="Filtrar nível do log">
              <option value="ALL" ${state.logFilter === 'ALL' ? 'selected' : ''}>Todos os níveis</option>
              <option value="OK" ${state.logFilter === 'OK' ? 'selected' : ''}>OK / Sucesso</option>
              <option value="INFO" ${state.logFilter === 'INFO' ? 'selected' : ''}>Informação</option>
              <option value="WARN" ${state.logFilter === 'WARN' ? 'selected' : ''}>Alertas</option>
            </select>
            <button class="ds-btn ds-btn-secondary py-1.5 px-3 text-[12px]" onclick="exportLogsText()">
              <i data-lucide="download" class="w-3.5 h-3.5"></i><span>Exportar log (.txt)</span>
            </button>
          </div>
        </div>
        <div class="rounded-xl border overflow-hidden" style="background-color: var(--bg-app); border-color: var(--border-subtle);">
          <div class="max-h-72 overflow-y-auto divide-y" style="border-color: var(--border-subtle);">
            ${filteredLogs.length ? filteredLogs.map(log => {
              const lvlColor = log.level === 'OK' ? 'var(--success)' : log.level === 'WARN' ? 'var(--warning)' : log.level === 'ERR' ? 'var(--danger)' : 'var(--info)';
              return `
                <div class="px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-baseline gap-3 text-[12px]">
                  <span class="mono-num whitespace-nowrap" style="color: var(--text-muted);">${log.time}</span>
                  <span class="mono-num font-bold w-12 flex-shrink-0" style="color: ${lvlColor};">[${log.level}]</span>
                  <span class="mono-num w-24 flex-shrink-0" style="color: var(--text-secondary);">${esc(log.source)}</span>
                  <span style="color: var(--text-primary);">${esc(log.msg)}</span>
                </div>`;
            }).join('') : '<div class="px-3.5 py-6 text-center text-[12px]" style="color: var(--text-muted);">Nenhum evento neste filtro.</div>'}
          </div>
        </div>
      </div>
    </div>`;
}

/* ================= TELA 8: CONFIGURAÇÕES ================= */
function renderSettings() {
  const s = state.appSettings;
  const isTauri = typeof window !== 'undefined' && !!(window.__TAURI__ && window.__TAURI__.event);
  const webSerialOk = isTauri || (typeof navigator !== 'undefined' && !!navigator.serial);
  return `
    <div class="space-y-6 max-w-3xl">
      <div>
        <h2 class="ds-section-title">Preferências do aplicativo</h2>
        <p class="text-[13px]" style="color: var(--text-secondary);">Ajuste o comportamento da interface e a conexão com o volante. Estas preferências ficam salvas neste navegador.</p>
      </div>

      <div class="ds-card space-y-4">
        <h3 class="ds-card-title">Conexão e interface</h3>
        <div class="p-4 rounded-xl border flex flex-wrap items-center justify-between gap-4" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
          <div>
            <div class="text-[14px] font-semibold">Porta serial USB (Web Serial)</div>
            <p class="text-[12px] mt-0.5 m-0" style="color: var(--text-secondary);">
              ${isTauri ? 'Aplicativo desktop Rust (Tauri): a porta serial é aberta pelo backend (crate serialport) a 115200 baud, sem Web Serial.'
                        : webSerialOk ? 'Disponível neste navegador. Taxa 115200, mesma da GUI Processing. Requer Chrome/Edge em página segura (https ou localhost).'
                        : 'Web Serial não disponível neste navegador/contexto. Use Chrome ou Edge atualizado, aberto via https ou http://localhost.'}
            </p>
          </div>
          <span class="ds-badge ${webSerialOk ? 'badge-success' : 'badge-warning'}"><span>${isTauri ? 'Desktop Rust' : webSerialOk ? 'Suportado' : 'Indisponível'}</span></span>
        </div>
        <div class="p-4 rounded-xl border flex items-center justify-between gap-4" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
          <div>
            <div class="text-[14px] font-semibold">Tema visual</div>
            <p class="text-[12px] mt-0.5 m-0" style="color: var(--text-secondary);">FFB Control Center (superfícies escuras de alto contraste para uso em cockpit) — tokens de design.md.</p>
          </div>
          <span class="ds-badge badge-neutral">Escuro técnico (Padrão)</span>
        </div>
        <div class="p-4 rounded-xl border flex items-center justify-between gap-4" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
          <div>
            <div class="text-[14px] font-semibold">Reconexão automática à porta já concedida</div>
            <p class="text-[12px] mt-0.5 m-0" style="color: var(--text-secondary);">Ao abrir, reconecta sozinho se o navegador já tiver autorizado esta porta serial anteriormente.</p>
          </div>
          <button type="button" role="switch" class="ds-switch" aria-checked="${s.autoReconnect}" onclick="toggleAppSetting('autoReconnect')">
            <span class="ds-switch-thumb"></span>
          </button>
        </div>
      </div>

      <div class="ds-card space-y-4">
        <h3 class="ds-card-title">Simulação e segurança</h3>
        <div class="p-4 rounded-xl border flex items-center justify-between gap-4" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
          <div>
            <div class="text-[14px] font-semibold">Simulação de telemetria</div>
            <p class="text-[12px] mt-0.5 m-0" style="color: var(--text-secondary);">Gera ângulo e força simulados localmente para demonstrar a interface sem hardware. Sempre identificado como simulação.</p>
          </div>
          <button type="button" role="switch" class="ds-switch" aria-checked="${s.simulation}" onclick="toggleAppSetting('simulation')">
            <span class="ds-switch-thumb"></span>
          </button>
        </div>
        <div class="p-4 rounded-xl border flex items-center justify-between gap-4" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
          <div>
            <div class="text-[14px] font-semibold">Confirmar ações perigosas</div>
            <p class="text-[12px] mt-0.5 m-0" style="color: var(--text-secondary);">Exige confirmação antes de recalibrar o encoder (R), enviar a config. PWM/DAC (W) e excluir perfis.</p>
          </div>
          <button type="button" role="switch" class="ds-switch" aria-checked="${s.confirmDangerous}" onclick="toggleAppSetting('confirmDangerous')">
            <span class="ds-switch-thumb"></span>
          </button>
        </div>
        <div class="p-4 rounded-xl border flex items-center justify-between gap-4" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
          <div>
            <div class="text-[14px] font-semibold">Inicialização segura</div>
            <p class="text-[12px] mt-0.5 m-0" style="color: var(--text-secondary);">Ao conectar, apenas lê a configuração do firmware (U/V/S) — nada é enviado ao volante até você aplicar alterações.</p>
          </div>
          <span class="ds-badge badge-success"><span>Sempre ativo</span></span>
        </div>
      </div>
    </div>`;
}
