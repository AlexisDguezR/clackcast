fn main() {
    #[cfg(target_os = "macos")]
    {
        if let Ok(out) = std::process::Command::new("xcrun")
            .args(["clang", "--print-file-name=libclang_rt.osx.a"])
            .output()
            && out.status.success()
        {
            let path = String::from_utf8_lossy(&out.stdout);
            if let Some(dir) = std::path::Path::new(path.trim()).parent() {
                println!("cargo:rustc-link-search=native={}", dir.display());
                println!("cargo:rustc-link-lib=static=clang_rt.osx");
            }
        }
    }
    tauri_build::build()
}
