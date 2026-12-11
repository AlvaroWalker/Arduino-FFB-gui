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

/* ================= TELA 9: ATUALIZAÇÃO DE FIRMWARE (design.md §8.8) ================= */
const FLASH_TAG = {
  a: 'Autocalib. pedais', b: '2 eixos FFB', c: 'Botão centro D2', d: 'Sem encoder óptico', e: 'Botões extras A2/A3',
  f: 'Câmbio XY', g: 'DAC MCP4725', h: 'Hat switch', i: 'Média de entradas', k: 'Eixo gás/freio comb.',
  l: 'Load cell HX711', n: 'Button box Nano', p: 'Sem EEPROM', r: 'Shift registers (24 botões)',
  s: 'ADC ADS1015', t: 'Matriz 4×4', u: '2× AS5600', w: 'AS5600', x: 'Eixo FFB selecionável', z: 'Z-index',
};
function variantSpec(v) {
  const o = new Set((v.options || '').split(''));
  const has = c => o.has(c);
  const tags = [...o].map(c => FLASH_TAG[c]).filter(Boolean);
  const encoder = has('w') ? (has('u') ? '2× AS5600 via TCA9548A' : 'AS5600 magnético (I2C)')
    : has('d') ? 'Potenciômetro (entrada analógica)' : 'Óptico em quadratura';
  const pedals = [
    has('a') ? 'Autocalibração' : 'Calibração manual',
    has('s') ? 'ADC ADS1015 12 bits' : has('i') ? 'Média de 4 amostras (12 bits)' : 'ADC interno 10 bits',
    has('l') ? 'Load cell HX711 no freio' : null,
    has('k') ? 'Eixo combinado gás/freio' : null,
  ].filter(Boolean).join(' • ');
  const buttons = [
    has('t') ? 'Matriz 4×4 (16 botões)' : null,
    has('n') ? 'Button box Nano (16 botões)' : null,
    has('r') ? 'Shift registers SN74ALS166N (24 botões)' : null,
    has('f') ? 'Câmbio H XY analógico' : null,
    has('h') ? 'Hat switch (botões 1–4)' : null,
    has('e') ? '2 botões extras (A2/A3)' : null,
    has('c') ? 'Botão de recentralizar (D2)' : null,
  ].filter(Boolean);
  const requires = [
    'Leonardo/Micro/ProMicro (ATmega32U4) + motor/driver BTS7960',
    has('w') ? 'Sensor AS5600' : null,
    has('u') ? 'Multiplexador I2C TCA9548A' : null,
    has('g') ? 'DAC MCP4725' : null,
    has('s') ? 'ADS1015' : null,
    has('l') ? 'HX711 + célula de carga' : null,
    has('n') ? 'Arduino Nano/Uno (button box)' : null,
    has('r') ? '3× SN74ALS166N' : null,
    has('f') ? 'Câmbio H analógico XY' : null,
  ].filter(Boolean);
  const summaryTags = [...o].filter(c => c !== 'd' && c !== 'w').map(c => FLASH_TAG[c]).filter(Boolean);
  return {
    tags,
    summary: summaryTags.length
      ? `Encoder ${encoder.toLowerCase()} • ${has('g') ? 'saída DAC' : 'saída PWM'}${has('b') ? ' em 2 eixos' : ''} • ${summaryTags.join(', ').toLowerCase()}`
      : `Variante básica: encoder ${encoder.toLowerCase()}, saída ${has('g') ? 'DAC' : 'PWM'} em ${has('b') ? '2 eixos' : '1 eixo'}, sem opcionais.`,
    rows: [
      { label: 'Encoder', value: encoder + (has('z') ? ' com Z-index' : '') },
      { label: 'Saída de força', value: has('g') ? (has('b') ? 'DAC MCP4725 12 bits · 2 canais' : 'DAC MCP4725 12 bits · 1 canal') : (has('b') ? 'PWM 16 bits · 2 eixos (4 canais)' : 'PWM 16 bits · 1 eixo') },
      { label: 'Pedais', value: pedals },
      { label: 'Botões e câmbio', value: buttons.length ? buttons.join(' • ') : 'Botões diretos (padrão)' },
      { label: 'Eixo FFB selecionável', value: has('x') ? 'Sim — X / Y / Z / RX / RY' : 'Não — fixo no eixo X' },
      { label: 'EEPROM', value: has('p') ? 'Não — padrões de fábrica a cada boot' : 'Sim — parâmetros salvos (comando A)' },
      { label: 'Placa / pinout', value: v.board === 'promicro' ? 'ProMicro (pinout alternativo)' : 'Leonardo / Micro (padrão)' },
    ],
    requires,
  };
}

function variantEncoderKind(v) {
  const o = new Set((v.options || '').split(''));
  if (o.has('w')) return o.has('u') ? 'dual' : 'as5600';
  if (o.has('d')) return 'pot';
  return 'optical';
}
function variantOutputKind(v) {
  const o = new Set((v.options || '').split(''));
  if (o.has('g')) return o.has('b') ? 'dac2' : 'dac1';
  return o.has('b') ? 'pwm2' : 'pwm1';
}
function flashFilters() {
  if (!state.flash.filters) state.flash.filters = { encoder: 'all', output: 'all', feats: [] };
  return state.flash.filters;
}
function flashFiltered() {
  const F = state.flash, f = flashFilters();
  return (window.FFB_FIRMWARE_MANIFEST || []).filter(v => {
    if (v.board !== F.board) return false;
    if (f.encoder !== 'all' && variantEncoderKind(v) !== f.encoder) return false;
    if (f.output !== 'all') {
      const k = variantOutputKind(v);
      const ok = f.output === 'dac' ? (k === 'dac1' || k === 'dac2') : k === f.output;
      if (!ok) return false;
    }
    const o = new Set((v.options || '').split(''));
    for (const ft of f.feats) {
      if (ft === 'eeprom') { if (o.has('p')) return false; }
      else if (!o.has(ft)) return false;
    }
    return true;
  });
}

function renderFirmware() {
  const F = state.flash;
  const isTauri = typeof window !== 'undefined' && !!(window.__TAURI__ && window.__TAURI__.event);
  const manifest = window.FFB_FIRMWARE_MANIFEST || [];
  const allBoard = manifest.filter(v => v.board === F.board);
  const variants = flashFiltered();
  const selected = variants.find(v => v.file === F.file) || variants[0];
  const flt = flashFilters();
  const encCount = k => allBoard.filter(v => variantEncoderKind(v) === k).length;
  const ENC_OPTS = [
    { k: 'optical', t: 'Óptico em quadratura', d: 'Encoder incremental padrão (sem I2C)',
      tip: 'Encoder incremental nos pinos A/B (e canal Z opcional com a opção z). O CPR segue o disco do encoder (comando O). Libera SDA/SCL para outros periféricos I2C.' },
    { k: 'as5600', t: 'AS5600 magnético', d: 'Sensor absoluto I2C no eixo',
      tip: 'Sensor magnético absoluto AS5600 via I2C (SDA/SCL), com ímã no eixo. CPR típico 4096 (4 × 1024 pulsos). Ocupa o barramento I2C.' },
    { k: 'dual', t: '2× AS5600', d: 'Dois sensores via TCA9548A',
      tip: 'Dois AS5600 alternados pelo multiplexador TCA9548A (um para o eixo X, outro para o Y). Exige também a opção b (2 eixos FFB).' },
    { k: 'pot', t: 'Potenciômetro', d: 'Sem encoder óptico — entrada analógica',
      tip: 'Potenciômetro ligado ao eixo X (entrada analógica). O CPR segue a resolução do ADC: 1024 (10 bits), 2048 (ADS1015) ou 4096 (média de amostras).' },
  ];
  const OUT_OPTS = [
    { k: 'all', t: 'Todas', tip: 'Mostra variantes com qualquer tipo de saída de força.' },
    { k: 'pwm1', t: 'PWM · 1 eixo', tip: 'Saída digital PWM de 16 bits em 2 canais (esquerda/direita) para 1 eixo de FFB, via ponte H (ex.: BTS7960).' },
    { k: 'pwm2', t: 'PWM · 2 eixos', tip: 'Quatro canais PWM para 2 eixos de FFB (opção b). Exige segundo motor/driver e segundo encoder.' },
    { k: 'dac', t: 'DAC MCP4725', tip: 'Saída analógica de 12 bits via DAC externo MCP4725 (1 canal; 2 canais com a opção b). Substitui o PWM.' },
  ];
  const FEAT_OPTS = [
    { k: 'l', t: 'Load cell', tip: 'Célula de carga + HX711 no freio (eixo Y). O fator de escala é o comando B (1–255); 4 ≈ leitura 1:1 do ADC de 24 bits.' },
    { k: 'f', t: 'Câmbio XY', tip: 'Câmbio H com dois potenciômetros (A4/A5 no Leonardo). Limites e configuração na tela Calibração (HA–HF).' },
    { k: 'h', t: 'Hat switch', tip: 'Usa os 4 primeiros botões como D-pad (hat switch de 8 direções).' },
    { k: 's', t: 'ADC ADS1015', tip: 'Conversor ADS1015 de 12 bits via I2C para os pedais (limites até 2047). Ocupa SDA/SCL — incompatível com Z-index.' },
    { k: 't', t: 'Matriz de botões', tip: 'Matriz 4×4 nos pinos digitais = 16 botões. Incompatível com load cell, shift registers e câmbio XY.' },
    { k: 'n', t: 'Button box Nano', tip: 'Button box externo com Arduino Nano/Uno dedicado (firmware próprio), 16 botões via serial.' },
    { k: 'r', t: 'Shift registers', tip: 'Três chips SN74ALS166N em série = 24 botões (shift-in paralelo).' },
    { k: 'x', t: 'Eixo FFB selecionável', tip: 'Permite trocar qual eixo analógico é ligado ao FFB (X/Y/Z/RX/RY), bits 5–7 do comando E.' },
    { k: 'z', t: 'Z-index', tip: 'Canal Z do encoder óptico: referência angular absoluta para recentralização automática (ocupa SDA/SCL incompatíveis).' },
    { k: 'eeprom', t: 'Com EEPROM', tip: 'Parâmetros salvos na EEPROM do Arduino e restaurados a cada boot (comando A). Sem isto (opção p), valem os padrões de fábrica.' },
  ];
  const stale = selected && selected.board === 'leonardo' && ['fxl', 'hfxnl', 'zhfxnl'].includes(selected.options);
  const stageIdx = { detect: 0, bootloader: 1, flash: 2, verify: 3 }[F.stage] ?? -1;
  const stageNames = ['Detecção', 'Bootloader', 'Gravação', 'Verificação'];
  const canFlash = isTauri && !!F.selectedPort && !!selected && !F.running;

  return `
    <div class="space-y-6">
      <div>
        <h2 class="ds-section-title">Atualização de firmware do volante</h2>
        <p class="text-[13px]" style="color: var(--text-secondary);">Escolha uma variante do firmware fw-v250 e instale na placa conectada. O app entra no bootloader do Arduino, grava a imagem com avrdude e verifica a versão instalada.</p>
      </div>

      ${isTauri ? '' : unsupportedNote('A gravação de firmware requer o app desktop (Rust/Tauri): o navegador não tem acesso ao processo de bootloader/avrdude. Nesta versão web você pode ver as variantes disponíveis, mas a instalação fica desabilitada.')}

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-7 space-y-5">
          <div class="ds-card space-y-4">
            <div class="ds-card-header">
              <h3 class="ds-card-title flex items-center gap-2">
                <i data-lucide="usb" class="w-4 h-4" style="color: var(--accent);"></i><span>Placa detectada</span>
              </h3>
              <button class="ds-btn ds-btn-secondary py-1.5 px-3 text-[12px]" ${isTauri && !F.running ? '' : 'disabled'} onclick="detectBoards()">
                <i data-lucide="search" class="w-3.5 h-3.5"></i><span>Detectar placas</span>
              </button>
            </div>
            ${!isTauri ? `<p class="text-[13px] m-0" style="color: var(--text-secondary);">Use o aplicativo desktop para detectar e gravar a placa. Firmware atual lido da conexão: <span class="mono-num font-semibold">${state.connected && state.firmware.version ? esc(state.firmware.version) : '—'}</span></p>` : ''}
            ${isTauri && F.ports.length === 0 ? `
              <div class="p-4 rounded-xl border text-center" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
                <i data-lucide="unplug" class="w-6 h-6 mx-auto mb-2" style="color: var(--text-muted);"></i>
                <p class="text-[13px] m-0" style="color: var(--text-secondary);">Nenhuma porta serial encontrada. Conecte o Arduino Leonardo/Micro/ProMicro por USB e clique em “Detectar placas”.</p>
              </div>` : ''}
            ${isTauri && F.ports.length ? `
              <div class="space-y-2">
                ${F.ports.map(p => `
                  <label class="flex items-center gap-3 p-3 rounded-lg border cursor-pointer" style="background-color: var(--surface-2); border-color: ${F.selectedPort === p.name ? 'var(--accent)' : 'var(--border-subtle)'};">
                    <input type="radio" name="flash-port" class="accent-[#27C2D1]" ${F.selectedPort === p.name ? 'checked' : ''} onchange="setFlashPort('${esc(p.name)}')" />
                    <span class="mono-num text-[13px] font-semibold" style="color: var(--text-primary);">${esc(p.name)}</span>
                    <span class="text-[12px]" style="color: var(--text-secondary);">${esc(p.product || 'porta serial')}</span>
                    <span class="mono-num text-[11px]" style="color: var(--text-muted);">${p.vid ? 'VID ' + p.vid.toString(16).toUpperCase().padStart(4, '0') + ' • PID ' + (p.pid || 0).toString(16).toUpperCase().padStart(4, '0') : ''}</span>
                    ${p.compatible ? '<span class="ds-badge badge-success ml-auto"><span>Compatível</span></span>' : '<span class="ds-badge badge-warning ml-auto"><span>Verificar</span></span>'}
                  </label>`).join('')}
              </div>
              <p class="text-[12px] m-0" style="color: var(--text-muted);">Firmware atual (se conectado): <span class="mono-num">${state.connected && state.firmware.version ? esc(state.firmware.version) : '—'}</span></p>` : ''}
          </div>

          <div class="ds-card space-y-4">
            <div class="ds-card-header">
              <h3 class="ds-card-title flex items-center gap-2">
                <i data-lucide="package" class="w-4 h-4" style="color: var(--accent);"></i><span>Escolher variante</span>
              </h3>
              <span class="ds-badge badge-neutral mono-num">${variants.length} imagens</span>
            </div>
            <div>
              <label class="text-[12px] font-semibold" style="color: var(--text-primary);" for="flash-board">Placa alvo</label>
              <select id="flash-board" class="ds-input w-full mt-1" ${F.running ? 'disabled' : ''} onchange="setFlashBoard(this.value)">
                <option value="leonardo" ${F.board === 'leonardo' ? 'selected' : ''}>Leonardo / Micro (ATmega32U4, pinout padrão)</option>
                <option value="promicro" ${F.board === 'promicro' ? 'selected' : ''}>ProMicro (pinout alternativo, opção m)</option>
              </select>
            </div>
            <div>
              <div class="text-[12px] font-semibold mb-1.5" style="color: var(--text-primary);">Seu encoder</div>
              <div class="grid grid-cols-2 gap-2">
                ${ENC_OPTS.map(o => `
                  <button type="button" class="p-3 rounded-lg border text-left transition-colors" ${F.running ? 'disabled' : ''}
                    data-tip="${esc(o.tip)}" title="${esc(o.tip)}"
                    onclick="setFlashEncoder('${o.k}')"
                    style="background-color: ${flt.encoder === o.k ? 'var(--surface-3)' : 'var(--surface-2)'}; border-color: ${flt.encoder === o.k ? 'var(--accent)' : 'var(--border-subtle)'};">
                    <div class="text-[13px] font-semibold" style="color: var(--text-primary);">${o.t}
                      <span class="mono-num text-[11px] font-normal" style="color: var(--accent);">${encCount(o.k)}</span></div>
                    <div class="text-[11px] mt-0.5" style="color: var(--text-muted);">${o.d}</div>
                  </button>`).join('')}
              </div>
              <button type="button" class="ds-btn ds-btn-ghost py-1 px-2 text-[12px] mt-1" ${F.running ? 'disabled' : ''} onclick="setFlashEncoder('all')">Mostrar todos os encoders</button>
            </div>
            <div>
              <div class="text-[12px] font-semibold mb-1.5" style="color: var(--text-primary);">Saída de força</div>
              <div class="flex flex-wrap gap-1.5">
                ${OUT_OPTS.map(o => `<button type="button" data-tip="${esc(o.tip)}" title="${esc(o.tip)}" class="ds-btn ${flt.output === o.k ? 'ds-btn-primary' : 'ds-btn-secondary'} py-1 px-2.5 text-[12px]" ${F.running ? 'disabled' : ''} onclick="setFlashOutput('${o.k}')">${o.t}</button>`).join('')}
              </div>
            </div>
            <div>
              <div class="text-[12px] font-semibold mb-1.5" style="color: var(--text-primary);">Recursos desejados</div>
              <div class="flex flex-wrap gap-1.5">
                ${FEAT_OPTS.map(o => `<button type="button" data-tip="${esc(o.tip)}" title="${esc(o.tip)}" class="ds-btn ${flt.feats.includes(o.k) ? 'ds-btn-primary' : 'ds-btn-secondary'} py-1 px-2.5 text-[12px]" ${F.running ? 'disabled' : ''} onclick="toggleFlashFeat('${o.k}')">${flt.feats.includes(o.k) ? '✓ ' : ''}${o.t}</button>`).join('')}
              </div>
              <p class="text-[11px] mono-num mt-2 mb-0" style="color: var(--text-muted);">${variants.length} de ${allBoard.length} variantes desta placa correspondem aos filtros.</p>
            </div>
            <div>
              <label class="text-[12px] font-semibold" style="color: var(--text-primary);" for="flash-variant">Imagem fw-v250</label>
              <select id="flash-variant" class="ds-input w-full mt-1" ${F.running || !variants.length ? 'disabled' : ''} onchange="setFlashFile(this.value)">
                ${variants.length ? variants.map(v => { const sp = variantSpec(v); return `<option value="${esc(v.file)}" ${selected && v.file === selected.file ? 'selected' : ''}>${esc(v.version)} — ${esc(sp.tags.join(', ').toLowerCase() || 'básica')} • ${Math.round(v.sizeBytes / 1024)} KB</option>`; }).join('') : '<option value="">Nenhuma variante com esta combinação — ajuste os filtros</option>'}
              </select>
            </div>
            ${selected ? (() => { const sp = variantSpec(selected); return `
              <div class="p-3.5 rounded-xl border space-y-3" style="background-color: var(--surface-2); border-color: var(--border-subtle);">
                <div>
                  <div class="mono-num text-[13px] font-semibold" style="color: var(--text-primary);">${esc(selected.file)} <span class="text-[11px] font-normal" style="color: var(--text-muted);">(${Math.round(selected.sizeBytes / 1024)} KB)</span></div>
                  <p class="text-[12px] mt-1 mb-0" style="color: var(--text-secondary);">${esc(sp.summary)}</p>
                </div>
                <div class="rounded-lg border overflow-hidden" style="border-color: var(--border-subtle); background-color: var(--bg-app);">
                  ${sp.rows.map(r => `
                    <div class="flex flex-wrap items-baseline gap-x-3 px-3 py-1.5 border-b last:border-b-0" style="border-color: var(--border-subtle);">
                      <span class="text-[11px] uppercase tracking-wider w-36 flex-shrink-0" style="color: var(--text-muted);">${r.label}</span>
                      <span class="text-[12px] font-medium" style="color: var(--text-primary);">${esc(r.value)}</span>
                    </div>`).join('')}
                </div>
                <div>
                  <div class="text-[11px] uppercase tracking-wider mb-1.5" style="color: var(--text-muted);">Exige no hardware</div>
                  <div class="flex flex-wrap gap-1.5">
                    ${sp.requires.map(rq => `<span class="text-[11px] px-2 py-0.5 rounded border" style="background-color: var(--surface-3); border-color: var(--border-subtle); color: var(--text-secondary);">${esc(rq)}</span>`).join('')}
                  </div>
                </div>
                ${stale ? `<p class="text-[12px] m-0" style="color: var(--warning);">Build anterior: esta variante excede a flash com o código atual (ver BUILDING.md do firmware); o HEX instalado é o último que coube.</p>` : ''}
              </div>`; })() : ''}
            <button class="w-full ds-btn ds-btn-primary py-2.5" ${canFlash ? '' : 'disabled'} onclick="startFlashInstall()">
              <i data-lucide="upload-cloud" class="w-4 h-4"></i>
              <span>${F.running ? 'Instalando…' : 'Instalar firmware selecionado'}</span>
            </button>
            <div class="p-3.5 rounded-xl border" style="background-color: rgba(242, 184, 75, 0.07); border-color: rgba(242, 184, 75, 0.35);">
              <div class="flex items-center gap-2 text-[13px] font-semibold mb-1.5" style="color: var(--warning);">
                <i data-lucide="shield-alert" class="w-4 h-4"></i><span>Antes de gravar</span>
              </div>
              <p class="text-[12px] m-0 leading-relaxed" style="color: var(--text-secondary);">
                Mantenha as mãos fora do aro e não desconecte o USB durante a gravação (cerca de 10 segundos). A placa reinicia no bootloader e volta com o novo firmware; seus parâmetros salvos na EEPROM são mantidos.
              </p>
            </div>
          </div>
        </div>

        <div class="lg:col-span-5 space-y-5">
          <div class="ds-card space-y-4">
            <h3 class="ds-card-title">Progresso da instalação</h3>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              ${stageNames.map((s, i) => `
                <div class="p-2 rounded-lg border text-[12px] flex items-center gap-2"
                  style="background-color: ${i === stageIdx ? 'var(--surface-3)' : 'var(--surface-2)'}; border-color: ${i === stageIdx ? 'var(--accent)' : 'var(--border-subtle)'};">
                  <span class="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold mono-num flex-shrink-0"
                    style="background-color: ${i < stageIdx || F.done ? 'var(--success)' : i === stageIdx ? 'var(--accent)' : 'var(--surface-1)'}; color: ${i <= stageIdx || F.done ? '#061317' : 'var(--text-secondary)'};">${i + 1}</span>
                  <span style="color: ${i === stageIdx ? 'var(--text-primary)' : 'var(--text-secondary)'};">${s}</span>
                </div>`).join('')}
            </div>
            <div class="rounded-xl border overflow-hidden" style="background-color: var(--bg-app); border-color: var(--border-subtle);">
              <div class="max-h-72 overflow-y-auto px-3.5 py-3 space-y-1 mono-num text-[11px]" style="color: var(--text-secondary);">
                ${F.log.length ? F.log.map(l => `<div>${esc(l)}</div>`).join('') : '<div style="color: var(--text-muted);">Nenhuma instalação executada nesta sessão.</div>'}
              </div>
            </div>
            ${F.error ? `<div class="flex items-start gap-2 text-[12px] px-3 py-2.5 rounded-lg border" style="background: rgba(239, 98, 108, 0.10); border-color: rgba(239, 98, 108, 0.4); color: var(--danger);"><i data-lucide="x-octagon" class="w-4 h-4 flex-shrink-0 mt-0.5"></i><span>${esc(F.error)} Se a placa ficou no bootloader, desconecte/reconecte o USB e tente novamente.</span></div>` : ''}
            ${F.done ? `<div class="flex items-start gap-2 text-[12px] px-3 py-2.5 rounded-lg border" style="background: rgba(53, 200, 138, 0.10); border-color: rgba(53, 200, 138, 0.4); color: var(--success);"><i data-lucide="check-circle-2" class="w-4 h-4 flex-shrink-0 mt-0.5"></i><span>Instalação concluída e versão verificada no dispositivo.</span></div>` : ''}
          </div>
        </div>
      </div>
    </div>`;
}
