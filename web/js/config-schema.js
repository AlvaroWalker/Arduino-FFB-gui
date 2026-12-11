/* ============================================================================
   FFB Control Center — schema real do firmware fw-v250 (Arduino FFB Wheel)
   Fonte: brWheel_my/docs/RS232 commands info.txt + wheel_control.pde (v2.6.6)
   Regra (design.md §20): nenhum limite/parâmetro fictício — tudo aqui é
   exatamente o que o firmware aceita e devolve na leitura "U".
   ============================================================================ */
window.FFB_SCHEMA = (() => {
  'use strict';

  const BAUD = 115200; // mesma taxa usada pela GUI Processing (Serial CDC)

  // Parâmetros escalares: id interno -> comando RS232, faixa real do firmware.
  // minTorque é FJ em unidades de 0.1% (0-200 = 0.0-20.0%); exibimos em %.
  const PARAMS = [
    { id: 'rotationAngle', label: 'Curso total de batente a batente', cmd: 'G', min: 30, max: 1800, step: 10, unit: '°',
      description: 'Ângulo total de rotação (lock-to-lock) em graus. Comando G do firmware.' },
    { id: 'cpr', label: 'CPR do encoder', cmd: 'O', min: 4, max: 600000, step: 4, unit: '', numOnly: true,
      description: 'Contagens por revolução do eixo do encoder. CPR = 4 × PPR × relação de engrenagens (1 se montado direto no aro). Para potenciômetro: 1024 (10 bit), 4096 (média) ou 2048 (ADS1015).' },
    { id: 'generalGain', label: 'Ganho geral (Overall Gain)', cmd: 'FG', min: 0, max: 200, step: 1, unit: '%', gain: true,
      description: 'Escala global aplicada sobre todos os efeitos de force feedback antes da saída para o motor.' },
    { id: 'constantGain', label: 'Ganho Constant', cmd: 'FC', min: 0, max: 200, step: 1, unit: '%', gain: true,
      description: 'Força constante enviada pelo simulador (efeito Constant Force do DirectInput).' },
    { id: 'damperGain', label: 'Ganho Damper', cmd: 'FD', min: 0, max: 200, step: 1, unit: '%', gain: true,
      description: 'Resistência proporcional à velocidade de giro. Ajuda a estabilizar oscilações rápidas.' },
    { id: 'frictionGain', label: 'Ganho Friction', cmd: 'FF', min: 0, max: 200, step: 1, unit: '%', gain: true,
      description: 'Resistência constante independente da velocidade angular. Simula atrito interno da coluna de direção.' },
    { id: 'periodicGain', label: 'Ganho Periodic', cmd: 'FS', min: 0, max: 200, step: 1, unit: '%', gain: true,
      description: 'Afeta somente os efeitos periódicos (senoide, triângulo, quadrado, serra para cima/baixo).' },
    { id: 'springGain', label: 'Ganho Spring', cmd: 'FM', min: 0, max: 200, step: 1, unit: '%', gain: true,
      description: 'Força de retorno proporcional ao afastamento do centro (0°).' },
    { id: 'inertiaGain', label: 'Ganho Inertia', cmd: 'FI', min: 0, max: 200, step: 1, unit: '%', gain: true,
      description: 'Simula a massa do conjunto: aumenta a sensação de peso ao iniciar/parar mudanças rápidas de trajetória.' },
    { id: 'centeringGain', label: 'Ganho Auto-centering', cmd: 'FA', min: 0, max: 200, step: 1, unit: '%', gain: true,
      description: 'Mola de centralização automática (efeito desktop). Puxa o volante para 0° quando nenhum jogo está controlando.' },
    { id: 'stopGain', label: 'Ganho End-stop', cmd: 'FB', min: 0, max: 200, step: 1, unit: '%', gain: true,
      description: 'Força dos batentes físicos (end stops) no fim do curso de rotação.' },
    { id: 'minTorque', label: 'Torque mínimo (Min Torque PWM)', cmd: 'FJ', min: 0, max: 20, step: 0.1, unit: '%', scaleToRaw: 10,
      description: 'Nível mínimo do sinal PWM/DAC (0.0–20.0% do máximo). Compensa zona morta do motor quando habilitada pelo jogo.' },
    { id: 'brakePressure', label: 'Pressão máxima do freio (load cell)', cmd: 'B', min: 1, max: 255, step: 1, unit: '',
      description: 'Fator de calibração da célula de carga HX711 (valor 4 ≈ leitura 1:1 do ADC de 24 bits). Cada célula tem sua força máxima.' },
  ];
  const byId = {};
  PARAMS.forEach(p => { byId[p.id] = p; });

  // Ordem dos 16 campos da resposta ao comando "U" (leitura completa).
  const U_FIELDS = [
    'rotationAngle', 'generalGain', 'damperGain', 'frictionGain', 'constantGain',
    'periodicGain', 'springGain', 'inertiaGain', 'centeringGain', 'stopGain',
    'minTorqueRaw', 'brakePressure', 'desktopByte', 'pwmSteps', 'cpr', 'pwmByte',
  ];

  // Byte de efeitos desktop (comando E): bits 0-4; bits 5-7 = índice do eixo FFB (opção 'x').
  const DESKTOP_BITS = [
    { key: 'autocenter', bit: 0, label: 'Auto-centering (mola desktop)' },
    { key: 'damper', bit: 1, label: 'Damper desktop' },
    { key: 'inertia', bit: 2, label: 'Inertia desktop' },
    { key: 'friction', bit: 3, label: 'Friction desktop' },
    { key: 'monitor', bit: 4, label: 'Monitor FFB (sinal via serial)' },
  ];
  const FFB_AXIS_OPTIONS = ['X', 'Y', 'Z', 'RX', 'RY']; // índice 0-4 (bits 5-7)

  // Saída PWM (comando W): bit0 tipo, bits2-5 frequência, bit1/bit6 modo.
  const PWM_TYPES = ['fast pwm', 'phase correct'];
  const PWM_MODES = ['pwm +-', 'pwm+dir', 'pwm0-50-100', 'rcm'];
  const PWM_MODES_2CH = ['2ch pwm +-', '2ch pwm+dir', '2ch pwm0-50-100', '2ch rcm'];
  const PWM_FREQS = ['40.0 kHz','20.0 kHz','16.0 kHz','8.0 kHz','4.0 kHz','3.2 kHz','1.6 kHz','976 Hz','800 Hz','488 Hz','533 Hz','400 Hz','244 Hz'];
  const PWM_FREQS_RCM = ['na','na','na','na','500 Hz','400 Hz','200 Hz','122 Hz','100 Hz','61 Hz','67 Hz','50 Hz','30 Hz'];
  // Saída DAC MCP4725 (opção 'g', mesmo byte W com outra leitura): bit7 on, bits6-5 modo.
  const DAC_MODES = ['dac +-', 'dac0-50-100', 'dac+dir', 'none'];
  const DAC_MODES_2CH = ['1ch dac +- (xFFB)', '2ch dac0-50-100', '2ch dac+dir', 'none'];

  // Efeitos da tela Efeitos: chave do ganho, badge e descrição distinta (design.md §8.4).
  const EFFECTS = [
    { param: 'constantGain', title: 'Constant (Força constante)', badge: 'Força direta do simulador', desktopBit: null,
      desc: 'Força constante no sentido e intensidade definidos pelo jogo (ex.: torque lateral em curvas). Sem síntese própria do firmware.' },
    { param: 'damperGain', title: 'Damper (Amortecimento)', badge: 'Dependente de velocidade', desktopBit: 'damper',
      desc: 'Resistência proporcional à velocidade de giro do volante. Estabiliza oscilações rápidas e simula viscosidade hidráulica.' },
    { param: 'frictionGain', title: 'Friction (Atrito mecânico)', badge: 'Resistência constante', desktopBit: 'friction',
      desc: 'Resistência constante, independente da velocidade angular. Simula o atrito interno da coluna e dos pneus.' },
    { param: 'periodicGain', title: 'Periodic (Periódico)', badge: 'Senoide / triângulo / quadrado', desktopBit: null,
      desc: 'Aplica-se somente aos efeitos periódicos do DirectInput (senoide, triângulo, quadrado e serras).' },
    { param: 'springGain', title: 'Spring (Mola)', badge: 'Posição central', desktopBit: null,
      desc: 'Força de retorno proporcional ao ângulo em relação ao centro (0°), usada principalmente por jogos sem telemetria nativa de FFB.' },
    { param: 'inertiaGain', title: 'Inertia (Inércia rotacional)', badge: 'Aceleração angular', desktopBit: 'inertia',
      desc: 'Simula massa e momento de inércia do conjunto: mais peso ao iniciar/interromper mudanças rápidas de trajetória.' },
    { param: 'centeringGain', title: 'Auto-centering (Centralização)', badge: 'Mola desktop', desktopBit: 'autocenter',
      desc: 'Mola que retorna o volante ao centro quando nenhum jogo está enviando efeitos. Atua também como efeito desktop.' },
    { param: 'stopGain', title: 'End-stop (Batentes)', badge: 'Fim de curso', desktopBit: null,
      desc: 'Força dos batentes nos limites do curso de rotação configurado. Ajuda a sentir o fim do curso sem pancada mecânica seca.' },
  ];

  // Opções da string de versão do fw-v250 (README do firmware).
  const OPTION_LETTERS = {
    a: 'Calibração automática de pedais', b: '2 eixos FFB (saída física dupla)',
    c: 'Botão hardware de recentralizar (D2)', d: 'Sem encoder óptico',
    e: '2 botões digitais extras (A2/A3)', f: 'Câmbio H XY analógico',
    g: 'DAC MCP4725 (saída analógica)', h: 'Hat switch (usa botões 1–4)',
    i: 'Média de entradas analógicas (4 amostras)', k: 'Eixo combinado gás/freio',
    l: 'Load cell HX711 (freio)', m: 'Pinout ProMicro', n: 'Button box Nano (16 botões)',
    p: 'Sem EEPROM (padrões a cada boot)', r: 'Shift registers SN74ALS166N (24 botões)',
    s: 'ADC ADS1015 12 bits', t: 'Matriz de botões 4×4', u: '2× AS5600 via TCA9548A',
    w: 'Encoder magnético AS5600', x: 'Eixo analógico selecionável para FFB',
    z: 'Z-index no encoder óptico',
  };

  // Padrões de fábrica (mesmos do wheel_control.pde: defParmFFB/effstatedef/pwmstatedef/CPRdef).
  function factoryDefaults() {
    return {
      rotationAngle: 1080, cpr: 2400,
      generalGain: 100, constantGain: 100, damperGain: 50, frictionGain: 50,
      periodicGain: 100, springGain: 100, inertiaGain: 50, centeringGain: 70, stopGain: 100,
      minTorque: 0, brakePressure: 45,
      desktop: { autocenter: true, damper: false, inertia: false, friction: false, monitor: false },
      ffbAxisIndex: 0,
      pwm: { type: 0, mode: 0, freqIndex: 3 },          // byte 12: fast pwm, 8 kHz, pwm+-
      dac: { enabled: true, mode: 0 },
    };
  }

  function desktopByte(cfg) {
    let b = 0;
    DESKTOP_BITS.forEach(d => { if (cfg.desktop && cfg.desktop[d.key]) b |= (1 << d.bit); });
    b |= ((cfg.ffbAxisIndex || 0) & 0x7) << 5;
    return b & 0xFF;
  }
  function parseDesktopByte(v) {
    const o = {};
    DESKTOP_BITS.forEach(d => { o[d.key] = !!(v & (1 << d.bit)); });
    return { desktop: o, ffbAxisIndex: (v >> 5) & 0x7 };
  }
  function pwmByte(cfg) {
    const p = cfg.pwm || {};
    return ((p.type & 1) | (((p.freqIndex || 0) & 0xF) << 2) |
      ((p.mode & 1) << 1) | (((p.mode >> 1) & 1) << 6)) & 0xFF;
  }
  function parsePwmByte(v) {
    // bit1 = LSB do modo (dir), bit6 = segundo bit (0-50-100): mode = bit1 + 2*bit6
    // 0=pwm+- 1=pwm+dir 2=pwm0-50-100 3=rcm (mesma numeração de pwmByte acima)
    const mode = ((v >> 1) & 1) + (((v >> 6) & 1) << 1);
    return { type: v & 1, mode, freqIndex: (v >> 2) & 0xF };
  }
  function dacByte(cfg) {
    const d = cfg.dac || {};
    return ((d.enabled ? 1 : 0) << 7) | (((d.mode || 0) & 0x3) << 5);
  }
  function parseDacByte(v) {
    return { enabled: !!(v & 0x80), mode: (v >> 5) & 0x3 };
  }

  // Validação de perfil importado (design.md §8.6): retorna config mesclada aos
  // padrões, com lista de erros (fora da faixa) e chaves desconhecidas.
  function validateConfig(input) {
    const errors = [], unknown = [];
    const cfg = factoryDefaults();
    const src = (input && typeof input === 'object') ? input : {};
    const known = new Set(PARAMS.map(p => p.id).concat(['desktop', 'ffbAxisIndex', 'pwm', 'dac', 'minTorqueRaw']));
    Object.keys(src).forEach(k => { if (!known.has(k)) unknown.push(k); });
    PARAMS.forEach(p => {
      if (src[p.id] === undefined) return;
      const v = Number(src[p.id]);
      if (!isFinite(v)) { errors.push(`${p.label}: valor não numérico`); return; }
      if (v < p.min || v > p.max) errors.push(`${p.label}: ${v} fora da faixa do firmware (${p.min}–${p.max}${p.unit ? ' ' + p.unit : ''}) — valor limitado à faixa`);
      cfg[p.id] = Math.min(p.max, Math.max(p.min, v));
    });
    if (src.minTorqueRaw !== undefined && src.minTorque === undefined) {
      const v = Number(src.minTorqueRaw);
      if (isFinite(v)) cfg.minTorque = Math.min(20, Math.max(0, v / 10));
    }
    if (src.desktop && typeof src.desktop === 'object') {
      DESKTOP_BITS.forEach(d => { if (typeof src.desktop[d.key] === 'boolean') cfg.desktop[d.key] = src.desktop[d.key]; });
    }
    if (src.ffbAxisIndex !== undefined) {
      const v = Number(src.ffbAxisIndex);
      if (v >= 0 && v <= 4) cfg.ffbAxisIndex = Math.floor(v);
    }
    if (src.pwm && typeof src.pwm === 'object') {
      if (src.pwm.type === 0 || src.pwm.type === 1) cfg.pwm.type = src.pwm.type;
      if (src.pwm.mode >= 0 && src.pwm.mode <= 3) cfg.pwm.mode = Math.floor(src.pwm.mode);
      if (src.pwm.freqIndex >= 0 && src.pwm.freqIndex <= 12) cfg.pwm.freqIndex = Math.floor(src.pwm.freqIndex);
    }
    if (src.dac && typeof src.dac === 'object') {
      if (typeof src.dac.enabled === 'boolean') cfg.dac.enabled = src.dac.enabled;
      if (src.dac.mode >= 0 && src.dac.mode <= 3) cfg.dac.mode = Math.floor(src.dac.mode);
    }
    return { config: cfg, errors, unknown };
  }

  const SEED_PROFILES = () => {
    const base = factoryDefaults();
    const gt3 = JSON.parse(JSON.stringify(base));
    gt3.rotationAngle = 540; gt3.generalGain = 78; gt3.minTorque = 0;
    const formula = JSON.parse(JSON.stringify(base));
    formula.rotationAngle = 360; formula.generalGain = 85; formula.inertiaGain = 0; formula.damperGain = 14; formula.frictionGain = 8;
    const rally = JSON.parse(JSON.stringify(base));
    rally.rotationAngle = 900; rally.generalGain = 68; rally.frictionGain = 5; rally.damperGain = 18; rally.inertiaGain = 10; rally.springGain = 15;
    return {
      gt3: { id: 'gt3', name: 'GT3 / Endurance', description: 'Equilíbrio entre retorno de pista, peso progressivo em curvas de alta e amortecimento controlado.', updatedAt: 'Perfil inicial', config: gt3 },
      formula: { id: 'formula', name: 'Formula / Open Wheel', description: 'Resposta direta e rápida com ângulo reduzido (360°), baixa inércia e leitura detalhada de zebras.', updatedAt: 'Perfil inicial', config: formula },
      rally: { id: 'rally', name: 'Rally / Drift', description: 'Rotação ampla (900°), baixa fricção para contra-esterço rápido e amortecimento moderado.', updatedAt: 'Perfil inicial', config: rally },
    };
  };

  return {
    BAUD, PARAMS, byId, U_FIELDS, DESKTOP_BITS, FFB_AXIS_OPTIONS, EFFECTS,
    PWM_TYPES, PWM_MODES, PWM_MODES_2CH, PWM_FREQS, PWM_FREQS_RCM,
    DAC_MODES, DAC_MODES_2CH, OPTION_LETTERS,
    factoryDefaults, desktopByte, parseDesktopByte, pwmByte, parsePwmByte, dacByte, parseDacByte,
    validateConfig, SEED_PROFILES,
  };
})();
