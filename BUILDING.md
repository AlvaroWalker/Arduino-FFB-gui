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
