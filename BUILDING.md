# Build e arquitetura da GUI (Processing, web e Rust/Tauri)

## Resumo

Antes: instalar Processing 3.5.4 + Java 8, instalar na mão as bibliotecas
GameControlPlus, Sprites e ControlP5, e mover todos os `.pde` para uma pasta
chamada `wheel_control`.

Agora a estrutura já é a padrão do Processing e **um comando** baixa tudo pinado:

```
wheel_control/            <- sketch (Processing exige pasta com o nome do .pde principal)
  wheel_control.pde       <- .pde principal (+ demais classes .pde)
  data/                   <- imagens, fontes, perfis, manual
  code/
tools/build_gui.py        <- baixa Processing 4.4.8 portátil (sha256 verificado) + bibliotecas
```

```bash
python tools/build_gui.py setup    # Processing 4.4.8 + GameControlPlus/Sprites/controlP5 em .tools/
python tools/build_gui.py build    # compilação headless (processing-java --build)
python tools/build_gui.py all --export   # + exporta o app executável para build-app/
```

Windows (PowerShell): `.\tools\build_gui.ps1 all --export`

Requisitos: Python 3.10+ e internet (só no primeiro `setup`). O Processing
portátil e as bibliotecas ficam em `.tools/` do projeto
(`.tools/sketchbook/libraries/`). Único toque fora do projeto: o `setup`
grava a chave `sketchbook.path.four` no `preferences.txt` do PDE
(`%APPDATA%/Processing/preferences.txt` no Windows, `~/.processing/` nos demais)
apontando para `.tools/sketchbook` — é assim que o CLI headless encontra as
bibliotecas; apague essa linha para desfazer. Por limitação do CLI do
Processing 4.4.8 portátil (ele não enxerga as libs core de `modes/java/libraries`),
o script também copia a biblioteca Serial embutida para o sketchbook local.

Versões pinadas: Processing **4.4.8** (tag `processing-1308-4.4.8`, Java 17
embutido — não precisa de Java 8 instalado) e os zips upstream das bibliotecas
(`lagers.org.uk` para GameControlPlus/Sprites, `sojamo.de` para controlP5),
os mesmos arquivos que o-gerenciador de bibliotecas do Processing servia.

## Uso no dia a dia (sem script)

1. Rode `python tools/build_gui.py setup` uma vez.
2. Abra o PDE em `.tools/processing/.../Processing.exe` (ou `processing-java`)
   e abra a pasta `wheel_control/`, **ou** rode direto:
   `python tools/build_gui.py build` para só compilar.
3. Para gerar o executável standalone: `python tools/build_gui.py export`
   (saída em `build-app/`), equivalente ao `wheel_control.exe` das releases.

> Nota: o sketch continua exigindo hardware/Joystick HID real em tempo de
> execução (GameControlPlus lê o dispositivo DirectInput) e a porta COM do
> Arduino configurada (`data/COM_cfg.txt`, ver manual em `wheel_control/data/manual.txt`).
> O build headless apenas compila — não abre janela nem acessa hardware.

---

## Interface web (`web/`) — FFB Control Center

Nova interface em HTML/CSS/JS puro (sem build), seguindo **`design.md`** deste
repositório — documento-base obrigatório para qualquer tela nova ou alteração
visual: tokens de cor/tipografia/espaçamento, componentes, estados e critérios
de §18 devem ser seguidos; decisões novas devem atualizar o `design.md`.

### Como rodar

```bash
python -m http.server 8765 --directory web --bind 127.0.0.1
# abrir http://127.0.0.1:8765/ no Chrome ou Edge e clicar "Conectar USB"
```

Web Serial exige contexto seguro: `https` ou `http://localhost`/`127.0.0.1`
funcionam; abrir via `file://` não concede a porta serial.

### Arquitetura

- `web/index.html` — esqueleto (sidebar/topbar/toasts/modal) + CSS do design system.
- `web/js/config-schema.js` — schema real do fw-v250: parâmetros, comandos RS232,
  faixas, defaults de fábrica, modos PWM/DAC, bits de efeitos desktop, opções por
  letra da versão e validação de perfis. Fonte: `RS232 commands info.txt` do firmware.
- `web/js/screens.js` + `web/js/screens2.js` — as 8 telas (Visão geral, Volante,
  Force Feedback, Efeitos, Calibração, Perfis, Diagnóstico, Configurações).
- `web/js/app.js` — estado (distinção editado × aplicado), transporte Web Serial
  (115200 baud, mesmo protocolo da GUI Processing: lê `V`/`U`/`S`, grava parâmetros,
  salva com `A`, confirma relendo `U`), Gamepad API para o ângulo ao vivo e
  simulação local explicitamente identificada (desligada por padrão).

### App desktop Rust (Tauri) — mesma interface, executável nativo

O mesmo `web/` roda como app desktop via **Tauri v2** (backend Rust em
`src-tauri/`), com a interface **idêntica** à versão navegador — só muda o
transporte: no desktop quem abre a porta serial é o Rust (crate `serialport`,
115200 baud), e as linhas do firmware chegam ao JS pelo evento `serial-line`.
No navegador, `app.js` usa Web Serial. As telas (`screens.js`/`screens2.js`) e o
schema são compartilhados sem alteração.

Pré-requisitos (Windows): Rust (`rustup`), MSVC Build Tools (Visual Studio
2022) e runtime WebView2 (pré-instalado no Windows 11).

```bash
# rodar o app (debug, carrega web/ como frontendDist)
cargo run --manifest-path src-tauri/Cargo.toml

# gerar o instalador/versão release (requer tauri-cli: cargo install tauri-cli)
cargo tauri build --manifest-path src-tauri/Cargo.toml
```

Comandos expostos ao frontend (`src/main.rs`): `list_ports`,
`serial_connect` (escolhe a porta Arduino VID 0x2341 se nenhuma for pedida),
`serial_write`, `serial_disconnect`. Tailwind e Lucide são servidos de
`web/vendor/` (baixados localmente), então o app funciona offline; fontes do
Google têm fallback de sistema se não houver rede.

### Instalador de firmware (tela Atualização, só desktop)

A tela **Atualização** (design.md §8.8) instala uma variante do fw-v250 na placa:

1. **Detecção:** `list_ports` (Rust) lista as portas com produto e VID/PID; a UI
   marca compatíveis (Arduino VID `0x2341`, SparkFun `0x1B4F` ou produto
   Leonardo/Micro/ProMicro) e o usuário escolhe a porta.
2. **Escolha guiada:** filtros por tipo de encoder (óptico/AS5600/2×AS5600/
   potenciômetro), saída (PWM 1–2 eixos, DAC) e recursos (load cell, câmbio XY,
   hat, ADC, matriz, Nano, shift registers, eixo FFB, Z-index, EEPROM) reduzem
   as 96 imagens embarcadas (47 Leonardo/Micro + 49 ProMicro, origem:
   `Arduino-FFB-wheel/brWheel_my/{leonardo,promicro} hex/fw_v250/`, copiadas para
   `src-tauri/resources/firmware/fw_v250/<placa>/` com `manifest.json` espelhado
   em `web/js/firmware-manifest.js`). Cada variante mostra sua especificação
   completa (encoder, saída, pedais, botões/câmbio, EEPROM, pinout e hardware
   exigido) derivada das letras da opção — ver `variantSpec()` em `screens2.js`.
   As 3 variantes Leonardo com overflow pré-existente (`fxl/hfxnl/zhfxnl`) são
   sinalizadas como build anterior.
3. **Gravação (`flash_firmware` em `src/main.rs`):** fecha a CDC, faz o touch de
   1200 baud, aguarda a porta do bootloader (VID 2341, PID 0036/0037) por até
   15 s e grava com o **avrdude embutido** (`src-tauri/resources/avrdude/`,
   build oficial do Arduino 6.3.0-arduino9 apenas para Windows por enquanto;
   Linux/macOS precisam do binário da plataforma ou do avrdude do sistema),
   emitindo o progresso pelo evento `flash-progress`.
4. **Verificação:** o frontend reconecta e relê `V`/`U`; só então afirma sucesso.

Na versão web a tela existe apenas para consulta das variantes (detecção e
gravação desabilitadas, com explicação) — Web Serial não expõe o processo de
bootloader/avrdude. Para regenerar as imagens a partir do repo do firmware,
recopie as pastas `fw_v250` e gere `firmware-manifest.js`/`manifest.json` a
partir dos nomes dos `.hex` (versão + letras de opção).

### Regras aplicadas (design.md)

- Só são exibidos controles que o firmware/variante conectados suportam; o resto
  aparece como explicação de indisponibilidade, nunca como controle falso.
- “Aplicado” só é afirmado após a releitura `U` confirmar os valores no dispositivo.
- Mudanças de PWM/DAC (comando W) exigem confirmação e aviso de reinício do Arduino.
- Perfis ficam no `localStorage` do navegador, com importar/exportar JSON
  validado contra as faixas reais do firmware.

### Mapa tela → comandos do firmware (web/Rust)

| Tela | Comandos usados | Origem dos dados |
|---|---|---|
| Visão geral | `V`, `U`, `S` (leitura) | Status: firmware/encoder/PWM steps; ângulo: Gamepad API ou simulação identificada; força: Monitor FFB serial ou simulação |
| Volante | `G` (rotação), `O` (CPR), `C` (centro), `R` (recalibrar, confirmação), `Z` (reset Z, só opção `z`), `S` | Ângulo ao vivo via Gamepad HID |
| Force Feedback | `FG`, `FJ`, `B`, `E` (desktop/monitor/eixo `x`), `W` (PWM/DAC, confirmação + reinício) | `U` para passos/byte atuais |
| Efeitos | `FC FD FF FS FM FI FA FB`, bits desktop do `E` | — |
| Calibração | `V`/`S`, `C`, `G` (via draft), `A` (salvar), `P`, `YA–YH`, `YR`, `HA–HF`, `HG`, `HR` | Wizard de 5 etapas do design.md |
| Perfis | Todos os de escrita, via fluxo Aplicar | `localStorage` (web/Rust) |
| Diagnóstico | `V`, `S`, `U` | Tabela de configurados + log da sessão |
| Configurações | — (preferências locais) | `localStorage` |

Fluxo de aplicação (botão da topbar): compara rascunho × aplicado → envia só os
comandos alterados → `A` salva na EEPROM (exceto variante `p`) → relê `U` →
só então marca como aplicado. Falha preserva as edições na tela.

### Formatos de perfil

- **Web/Rust (JSON):** `{schemaVersion:"1.0", hardwareTarget:"Arduino FFB Wheel fw-v250 (ATmega32U4)", profile:{name, description, config:{rotationAngle, cpr, generalGain, ..., minTorque, brakePressure, desktop:{...}, ffbAxisIndex, pwm:{type,mode,freqIndex}, dac:{enabled,mode}}}}`. Importar aceita também o objeto plano (`{name, rotationAngle, ...}`); valores fora da faixa são limitados e reportados, chaves desconhecidas são ignoradas e listadas.
- **Processing (legado):** 64 slots; `default` + `slot1..63` persistidos em `wheel_control/data/profileN.txt` (parâmetros FFB + limites de pedais/câmbio serializados). O perfil `default` usa os padrões de fábrica do firmware.

### Troubleshooting

- **App Rust abre com “127.0.0.1 se recusou a se conectar”:** você rodou o binário
  **debug** (`cargo build`/`cargo run` sem `--release`). Em debug o Tauri usa o
  `devUrl` (`http://127.0.0.1:8765`) em vez dos arquivos embutidos. Para o
  executável standalone, compile em release: `cargo build --release`
  (ou `cargo tauri build` para o instalador) e abra
  `src-tauri/target/release/ffb-control-center.exe`. Em dev, suba antes o
  servidor da seção web.
- **Web: “Conectar USB” não abre seletor:** Web Serial só existe em Chrome/Edge
  em contexto seguro (`https` ou `localhost`/`127.0.0.1`). Abrir via `file://`
  não concede porta — sirva com o `http.server` acima.
- **Web/Rust: conectado, mas valores não batem:** releia o Diagnóstico (comando
  `U`); se a topbar mostrar “não lidos”, reconecte — nada é enviado antes do
  primeiro `Aplicar`.
- **Processing: tela preta na primeira execução:** siga o passo a passo de
  `wheel_control/data/manual.txt` (criar `COM_cfg.txt` em `wheel_control/data/`
  ou usar o assistente de setup).
- **Porta ocupada:** feche a outra interface (Processing/web/Rust) — a CDC do
  Leonardo aceita um host por vez.

### Processo antes de commitar/subir

1. Compile e rode localmente (web no navegador; Rust com o exe **release**).
2. Exercite as telas afetadas (no mínimo: conectar/desconectar, editar →
   pendente → aplicar/descartar, simulação).
3. Só commitar e dar push **após autorização explícita** do mantenedor.
