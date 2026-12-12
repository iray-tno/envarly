use crate::{profile, profile_files, shell_sync};
use tauri_plugin_opener::OpenerExt;

#[tauri::command]
pub fn list_profiles() -> Result<Vec<profile_files::Summary>, String> {
    profile_files::list(&profile::profiles_dir())
}

#[tauri::command]
pub fn read_profile(name: String) -> Result<String, String> {
    profile_files::read(&profile::profiles_dir(), &name)
}

#[tauri::command]
pub fn profile_template(name: String, values: Vec<(String, String)>) -> Result<String, String> {
    profile::check_name(&name).map_err(|e| e.to_string())?;
    for (key, _) in &values {
        profile::check_var_name(key).map_err(|e| e.to_string())?;
    }
    Ok(profile::template(&name, &values))
}

#[tauri::command]
pub fn inspect_profile(text: String) -> Result<profile_files::Inspection, String> {
    profile_files::inspect(&text)
}

#[tauri::command]
pub fn save_profile(name: String, text: String, original: Option<String>) -> Result<(), String> {
    profile_files::save(&profile::profiles_dir(), &name, &text, original.as_deref())
}

#[tauri::command]
pub fn open_profile(app: tauri::AppHandle, name: Option<String>) -> Result<(), String> {
    let dir = profile::profiles_dir();
    let path = match name {
        Some(name) => profile_files::file(&dir, &name)?,
        None => {
            std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            dir
        }
    };
    app.opener()
        .open_path(path.to_string_lossy(), None::<&str>)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn profile_commands(name: Option<String>) -> Result<shell_sync::RefreshCommands, String> {
    let action = match name {
        Some(name) => {
            profile::check_name(&name).map_err(|e| e.to_string())?;
            format!("profile use {name}")
        }
        None => "profile off".to_owned(),
    };
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    Ok(shell_sync::shell_commands(&exe.to_string_lossy(), &action))
}
