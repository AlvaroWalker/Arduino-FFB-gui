# Arduino-FFB-gui

A graphical user interface for controlling and monitoring all aspects of the **[Arduino FFB wheel](https://github.com/ranenbg/Arduino-FFB-wheel)** via RS232 serial port. Wheel control v2.6.6 supports Arduino HEX firmware v250 and is backward compatible with v240, v230, v220, v210, v200, v190, v180 and v170. You can use a stand-alone wheel_control.exe file from the **[latest release](https://github.com/ranenbg/Arduino-FFB-gui/releases/latest)**, it already has all Java stuff embedded. For more details on how to set up and use the program correctly, please read the **[manual](https://github.com/ranenbg/Arduino-FFB-gui/tree/master/wheel_control/data/manual.txt)**. You can find some screenshots with step-by-step first-time run setup process in **[data](https://github.com/ranenbg/Arduino-FFB-gui/tree/master/wheel_control/data)** folder.

### Screenshot of GUI v2.6.6
![plot](./wheel_control/data/Wheel_control_v2_6_6.png)
![plot](./wheel_control/data/Wheel_control_v2_6_6_2ffb_axis.png)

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

## Troubleshooting - first time run

The program will look for all virtual COM port devices plugged into your PC, but it doesn't know to which COM port your Arduino is assigned. You can either follow the first-time run setup process and select your Arduino COM port from there, or if you experience the "stuck in black screen issue," you can do it manually. Locate the data folder (`wheel_control/data` inside the exported app) and create a txt file named COM_cfg.txt (do not put .txt in the file name, it is just the file extension). Open this file and type COMx, where x is the 1-digit number of the COM port where your Arduino is located. You can find it in the device manager under ports, an example is COM5. Save the file and close it, then try to run wheel control exe again as an administrator. If the problem still persists, you may try to install Processing IDE 3.5.4, download missing libraries, and try to run it as the source code from there. Note that all *.pde files live in the folder named wheel_control (with its data folder inside it), as required by Processing.
