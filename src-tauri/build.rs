fn main() {
    // Recompila (reembute os assets) quando a interface web mudar.
    println!("cargo:rerun-if-changed=../web");
    tauri_build::build()
}
