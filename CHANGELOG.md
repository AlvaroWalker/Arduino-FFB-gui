# Changelog — Arduino-FFB-gui

Formato baseado em [Keep a Changelog](https://keepachangelog.com/). Este
arquivo registra as mudanças relevantes de cada envio ao repositório
(fork `AlvaroWalker/Arduino-FFB-gui`); mensagens de commit trazem o log
detalhado da alteração.

## [Não lançado]

### Adicionado
- Tela **Atualização** (design.md §8.8): instalação de firmware no app desktop —
  detecção de placas por USB (VID/PID), escolha guiada de variante por tipo de
  encoder (óptico/AS5600/2×AS5600/potenciômetro), saída (PWM/DAC) e recursos,
  especificação completa de cada variante (o que faz + hardware exigido) e
  gravação via bootloader (touch 1200 baud) + avrdude embutido, com verificação
  da versão instalada. Na web, a tela é apenas consulta (explicado na UI).
- Especificação por variante na seleção de firmware: tabela encoder/saída/
  pedais/botões-câmbio/EEPROM/pinout derivada das letras de opção, com aviso
  nas 3 variantes Leonardo com overflow pré-existente.
- Tooltips descritivos (hover/foco) nas opções da tela Atualização: cards de
  encoder, saída de força e chips de recursos.
- `design.md` §8.8 (tela Atualização) e linha na tabela de telas do §6.
- Imagens da interface web em `docs/images/` (referenciadas no README).
- Este `CHANGELOG.md`.

### Corrigido
- `src-tauri/build.rs`: `cargo:rerun-if-changed=../web` para recompilar e
  reembutir os assets quando a interface muda.

## 2026-12-11 — Documentação dos três frontends

### Adicionado
- BUILDING.md: mapa tela → comandos RS232, formatos de perfil (JSON web/Rust ×
  slots Processing), troubleshooting (Tauri debug via `devUrl` × exe release
  standalone, Web Serial em contexto seguro, porta ocupada) e processo
  testar-antes-de-commitar.
- README: mapa de documentação (design.md, BUILDING, manual, doc RS232).

## 2026-12-11 — App desktop Rust (Tauri)

### Adicionado
- `src-tauri/`: backend Tauri v2 + crate `serialport` reusando a interface
  `web/` sem alteração visual; comandos `list_ports`, `serial_connect`
  (auto-seleção Arduino VID 0x2341), `serial_write`, `serial_disconnect`;
  eventos `serial-line`/`serial-closed`.
- `web/vendor/` (Tailwind Play CDN e Lucide vendorizados) para uso offline.
- Ícones do app (PNG/ICO) gerados.

### Verificado
- `cargo build --release` limpo; executável abre com a interface embutida.

## 2026-12-11 — Interface web FFB Control Center

### Adicionado
- `web/`: interface completa (8 telas do design.md) em HTML/CSS/JS sem build,
  com schema real do fw-v250, transporte Web Serial (leitura `V`/`U`/`S`,
  aplicação com confirmação via releitura `U`, EEPROM via `A`), ângulo ao vivo
  via Gamepad API, Monitor FFB serial, simulação local identificada e perfis
  em `localStorage` com importação/exportação JSON validada.
- `design.md` salvo na raiz como referência de design para novas telas.

## 2026-12-11 — Modernização do build Processing

### Adicionado
- `tools/build_gui.py` (+ wrappers): Processing 4.4.8 portátil pinado
  (sha256) + bibliotecas, compilação headless e exportação do app.
- Estrutura padrão do sketch em `wheel_control/`.

### Corrigido
- Removidas classes duplicadas/mortas que impediam a compilação
  (`Wheel_class`, `Dpad`, `Dugme`, `Graph`, `Slajder`) e incompatibilidade
  `frame` → `null` nos diálogos para Processing 4.
