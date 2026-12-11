// FFB Control Center — backend Rust (Tauri)
// A interface (web/) é exatamente a mesma do navegador; aqui só entra o
// transporte serial: abre a porta (115200 baud, como a GUI Processing),
// emite cada linha recebida como evento "serial-line" e escreve os
// comandos enviados pela interface com serial_write.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::io::{Read, Write};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};

const BAUD: u32 = 115200;
const ARDUINO_VID: u16 = 0x2341; // Arduino S.A.

struct SerialState {
    writer: Mutex<Option<Box<dyn serialport::SerialPort>>>,
    stop: Arc<AtomicBool>,
    thread: Mutex<Option<std::thread::JoinHandle<()>>>,
}

#[derive(Serialize)]
struct PortInfo {
    name: String,
    vid: Option<u16>,
    pid: Option<u16>,
    product: Option<String>,
    serial_number: Option<String>,
}

fn port_infos() -> Vec<PortInfo> {
    serialport::available_ports()
        .unwrap_or_default()
        .into_iter()
        .map(|p| {
            let (vid, pid, product, serial_number) = match &p.port_type {
                serialport::SerialPortType::UsbPort(info) => (
                    Some(info.vid),
                    Some(info.pid),
                    info.product.clone(),
                    info.serial_number.clone(),
                ),
                _ => (None, None, None, None),
            };
            PortInfo {
                name: p.port_name,
                vid,
                pid,
                product,
                serial_number,
            }
        })
        .collect()
}

#[tauri::command]
fn list_ports() -> Vec<PortInfo> {
    port_infos()
}

fn choose_port(requested: Option<String>) -> Result<String, String> {
    if let Some(name) = requested {
        return Ok(name);
    }
    let ports = port_infos();
    if let Some(p) = ports.iter().find(|p| p.vid == Some(ARDUINO_VID)) {
        return Ok(p.name.clone());
    }
    ports
        .first()
        .map(|p| p.name.clone())
        .ok_or_else(|| "Nenhuma porta serial encontrada. Conecte o Arduino por USB e tente novamente.".to_string())
}

#[tauri::command]
fn serial_connect(
    app: AppHandle,
    state: State<'_, SerialState>,
    port_name: Option<String>,
) -> Result<String, String> {
    // Fecha uma conexão anterior, se houver.
    let _ = serial_disconnect_inner(&state);

    let chosen = choose_port(port_name)?;
    let port = serialport::new(&chosen, BAUD)
        .timeout(Duration::from_millis(100))
        .open()
        .map_err(|e| format!("Falha ao abrir {}: {}", chosen, e))?;

    let mut reader_port = port
        .try_clone()
        .map_err(|e| format!("Falha ao clonar a porta: {}", e))?;

    state.stop.store(false, Ordering::SeqCst);
    let stop = state.stop.clone();
    let handle = std::thread::spawn(move || {
        let mut buf = vec![0u8; 1024];
        let mut pending = String::new();
        loop {
            if stop.load(Ordering::SeqCst) {
                break;
            }
            match reader_port.read(&mut buf) {
                Ok(0) => continue,
                Ok(n) => {
                    pending.push_str(&String::from_utf8_lossy(&buf[..n]));
                    while let Some(idx) = pending.find('\n') {
                        let line: String = pending.drain(..=idx).collect();
                        let line = line.trim_end_matches(['\r', '\n']).to_string();
                        if !line.is_empty() {
                            let _ = app.emit("serial-line", line);
                        }
                    }
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::TimedOut => continue,
                Err(_) => break,
            }
        }
        let _ = app.emit("serial-closed", ());
    });
    *state.thread.lock().unwrap() = Some(handle);

    // guarda o lado de escrita (a porta original)
    let mut guard = state.writer.lock().unwrap();
    *guard = Some(port);
    drop(guard);
    Ok(chosen)
}

#[tauri::command]
fn serial_write(state: State<'_, SerialState>, data: String) -> Result<(), String> {
    let mut guard = state.writer.lock().unwrap();
    let port = guard
        .as_mut()
        .ok_or_else(|| "Porta serial não aberta".to_string())?;
    port.write_all(data.as_bytes())
        .and_then(|_| port.flush())
        .map_err(|e| format!("Falha ao escrever na serial: {}", e))
}

fn serial_disconnect_inner(state: &SerialState) -> Result<(), String> {
    state.stop.store(true, Ordering::SeqCst);
    if let Some(mut w) = state.writer.lock().unwrap().take() {
        let _ = w.flush();
    }
    if let Some(h) = state.thread.lock().unwrap().take() {
        let _ = h.join();
    }
    Ok(())
}

#[tauri::command]
fn serial_disconnect(state: State<'_, SerialState>) -> Result<(), String> {
    serial_disconnect_inner(&state)
}

fn main() {
    tauri::Builder::default()
        .manage(SerialState {
            writer: Mutex::new(None),
            stop: Arc::new(AtomicBool::new(true)),
            thread: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![
            list_ports,
            serial_connect,
            serial_write,
            serial_disconnect
        ])
        .run(tauri::generate_context!())
        .expect("erro ao executar o FFB Control Center");
}
