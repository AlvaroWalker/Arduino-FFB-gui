# Arduino-FFB-gui

A graphical user interface for controlling and monitoring all aspects of the **[Arduino FFB wheel](https://github.com/ranenbg/Arduino-FFB-wheel)** via RS232 serial port. This repo ships three frontends for the same firmware (fw-v250): the new **web interface** + **Rust/Tauri desktop app** (`web/`, `src-tauri/`, see below) and the original Processing standalone app (`wheel_control/`). Wheel control v2.6.6 supports Arduino HEX firmware v250 and is backward compatible with v240, v230, v220, v210, v200, v190, v180 and v170. You can use a stand-alone wheel_control.exe file from the **[latest release](https://github.com/ranenbg/Arduino-FFB-gui/releases/latest)**, it already has all Java stuff embedded. For more details on how to set up and use the program correctly, please read the **[manual](https://github.com/ranenbg/Arduino-FFB-gui/tree/master/wheel_control/data/manual.txt)**. You can find some screenshots with step-by-step first-time run setup process in **[data](https://github.com/ranenbg/Arduino-FFB-gui/tree/master/wheel_control/data)** folder.

### Screenshot of GUI v2.6.6
![plot](./wheel_control/data/Wheel_control_v2_6_6.png)
![plot](./wheel_control/data/Wheel_control_v2_6_6_2ffb_axis.png)

## Web interface (new)

A new browser-based interface lives in [`web/`](web/index.html) — **FFB Control Center**, built following the design system in [`design.md`](design.md) (which is the reference for all future UI work in this repo: keep following it when creating or changing any screen). It talks to the firmware (fw-v250) over Web Serial using the same RS232 command protocol as the Processing GUI (`V`/`U`/`S` reads, parameter writes, `A` save to EEPROM), reads the wheel angle live via the Gamepad API, and only exposes parameters the connected firmware variant actually supports (options parsed from the version string).

Run it locally (Web Serial requires Chrome/Edge on a secure context — `localhost` counts):

```
python -m http.server 8765 --directory web --bind 127.0.0.1
# then open http://127.0.0.1:8765/ and click "Conectar USB"
```

See the Web section in [BUILDING.md](BUILDING.md) for details. The Processing GUI below remains available as the original standalone app.

![Web interface — overview (local simulation, no hardware)](docs/images/web-overview.jpg)
*Web interface — Overview screen (local simulation shown; real values come from the firmware via Web Serial).*

The **Atualização (Firmware update)** screen lets you pick a firmware variant by hardware — encoder type (optical / AS5600 / dual AS5600 / potentiometer), output (PWM / DAC), and desired features — with a full specification of what each variant does and what hardware it requires, shows compatible boards detected on USB, and (in the desktop app) flashes the selected image via the Arduino bootloader + bundled avrdude, verifying the installed version afterwards:

![Firmware update screen — variant specification](docs/images/web-firmware-update.jpg)
*Firmware update screen — guided variant selection with per-variant specification (install itself is desktop-only; see BUILDING.md).*

The same `web/` interface also runs as a native desktop app in Rust (**Tauri**, in [`src-tauri/`](src-tauri/src/main.rs)): identical UI, serial transport handled by the Rust `serialport` crate instead of Web Serial. Build/run with `cargo run --manifest-path src-tauri/Cargo.toml` (see [BUILDING.md](BUILDING.md)).

## Download - standalone app
+ ***[Latest Release](https://github.com/ranenbg/Arduino-FFB-gui/releases/latest)***
+ ***[Past Versions](https://github.com/ranenbg/Arduino-FFB-gui/releases)***

## How to compile the source

**Modern build (recommended):** the sketch now lives in the `wheel_control/` folder (the layout Processing requires), and one cross-platform command downloads the pinned Processing 4.4.8 portable install (Java 17 embedded, sha256-verified) plus the GameControlPlus, Sprites and ControlP5 libraries into `.tools/`:

```
python tools/build_gui.py setup          # download Processing 4.4.8 + libraries into .tools/
python tools/build_gui.py build          # headless compile check
python tools/build_gui.py all --export   # also export the standalone app to build-app/
```

See **[BUILDING.md](BUILDING.md)** for details. The original setup (Processing 3.5.4 + Java 8, libraries installed by hand via the Library Manager, .pde files in a folder named wheel_control) also still works.

## Documentation map — where everything is documented

| Need | Where |
|---|---|
| Design system (colors, typography, components, screens, safety rules) — **follow for all UI work** | [`design.md`](design.md) |
| Build/run everything (Processing GUI, web interface, Rust/Tauri desktop app), screen→command map, profile formats, troubleshooting | [`BUILDING.md`](BUILDING.md) |
| Step-by-step first-time setup of the Processing app (COM port wizard) | [`wheel_control/data/manual.txt`](wheel_control/data/manual.txt) |
| Firmware RS232 protocol (commands, ranges, `U` readout) | `Arduino-FFB-wheel/brWheel_my/docs/RS232 commands info.txt` |
| Firmware build + system architecture | `Arduino-FFB-wheel/BUILDING.md` |

Rule adopted for this repo: **test locally first and only commit/push after explicit approval** — see the pre-commit checklist in [BUILDING.md](BUILDING.md).

## Troubleshooting - first time run

The program will look for all virtual COM port devices plugged into your PC, but it doesn't know to which COM port your Arduino is assigned. You can either follow the first-time run setup process and select your Arduino COM port from there, or if you experience the "stuck in black screen issue," you can do it manually. Locate the data folder (`wheel_control/data` inside the exported app) and create a txt file named COM_cfg.txt (do not put .txt in the file name, it is just the file extension). Open this file and type COMx, where x is the 1-digit number of the COM port where your Arduino is located. You can find it in the device manager under ports, an example is COM5. Save the file and close it, then try to run wheel control exe again as an administrator. If the problem still persists, you may try to install Processing IDE 3.5.4, download missing libraries, and try to run it as the source code from there. Note that all *.pde files live in the folder named wheel_control (with its data folder inside it), as required by Processing.
