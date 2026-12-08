use crate::commands::diagnostics::SystemHost;
use crate::diagnostics;
use crate::env_store;
use crate::error::EnvarlyError;
use crate::process_env::{self, ProcessEnvDiff, ProcessInfo};
use crate::user_hive;

/// Running processes, sorted by name then PID.
#[tauri::command]
pub fn list_processes() -> Result<Vec<ProcessInfo>, EnvarlyError> {
    let mut processes = process_env::list_processes()?;
    processes.sort_by(|a, b| {
        a.name
            .to_lowercase()
            .cmp(&b.name.to_lowercase())
            .then(a.pid.cmp(&b.pid))
    });
    Ok(processes)
}

/// Reads a running process's environment (read-only) and compares it with
/// the registry's effective values, as `envarly process diff` does.
#[tauri::command]
pub fn inspect_process(pid: u32) -> Result<ProcessEnvDiff, EnvarlyError> {
    // Processes run with the signed-in user's environment, so comparing them
    // with another account's variables would mislead.
    if let Some(account) = user_hive::selected_account() {
        return Err(EnvarlyError::Process(format!(
            "switch back from {} to your own account to inspect processes",
            account.username
        )));
    }
    let process_vars = process_env::read_process_env(pid)?;
    let vars = env_store::read_all()?;
    let registry = diagnostics::effective_values(&vars, &SystemHost);
    Ok(process_env::compare(&process_vars, &registry))
}
