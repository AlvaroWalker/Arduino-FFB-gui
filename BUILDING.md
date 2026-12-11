# Build moderno da GUI (Processing 4, sem instalação manual)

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

### Regras aplicadas (design.md)

- Só são exibidos controles que o firmware/variante conectados suportam; o resto
  aparece como explicação de indisponibilidade, nunca como controle falso.
- “Aplicado” só é afirmado após a releitura `U` confirmar os valores no dispositivo.
- Mudanças de PWM/DAC (comando W) exigem confirmação e aviso de reinício do Arduino.
- Perfis ficam no `localStorage` do navegador, com importar/exportar JSON
  validado contra as faixas reais do firmware.
