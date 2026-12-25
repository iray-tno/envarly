#[cfg(windows)]
mod cli;
#[cfg(windows)]
mod commands;
#[cfg(windows)]
mod crypto;
mod diagnostics;
mod en_locale;
#[cfg(windows)]
mod env_backend;
mod env_store;
mod error;
pub mod export;
mod import;
mod model;
#[cfg(windows)]
mod path_backend;
mod path_edit;
mod path_manage;
mod process_env;
mod profile;
mod profile_files;
mod secrets;
mod shell_sync;
#[cfg(windows)]
mod snapshot;
#[cfg(windows)]
mod user_hive;

/// If CLI subcommand args are present, execute them and exit the process.
/// Returns normally (unit) when there are no subcommand args, so the caller can launch the GUI.
#[cfg(windows)]
pub fn try_run_cli() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.is_empty()
        || args
            .iter()
            .any(|arg| arg == "--demo" || arg.starts_with("--demo-fixture"))
    {
        return;
    }
    cli::run() // -> !  (either exits 0 on success or exits 1 on error)
}

#[cfg(windows)]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            commands::env::get_env_vars,
            commands::env::get_unsupported_env_values,
            commands::env::get_registry_snapshot,
            commands::env::set_env_var,
            commands::env::delete_env_var,
            commands::env::apply_env_changes,
            commands::snapshot::create_snapshot,
            commands::snapshot::list_snapshots,
            commands::snapshot::rename_snapshot,
            commands::snapshot::delete_snapshot,
            commands::snapshot::get_last_seen,
            commands::snapshot::save_last_seen,
            commands::path::validate_paths,
            commands::diagnostics::diagnose_environment,
            commands::path::expand_paths,
            commands::path::get_refresh_commands,
            commands::path::open_folder,
            commands::profiles::list_profiles,
            commands::profiles::read_profile,
            commands::profiles::profile_template,
            commands::profiles::inspect_profile,
            commands::profiles::save_profile,
            commands::profiles::open_profile,
            commands::profiles::profile_commands,
            commands::process::list_processes,
            commands::process::inspect_process,
            commands::export::export_vars,
            commands::export::export_custom,
            commands::export::parse_import,
            commands::env::is_elevated,
            commands::env::restart_as_admin,
            commands::path::get_path_status,
            commands::path::get_path_proposal,
            commands::path::check_command,
            commands::launch::get_launch_options,
            commands::launch::read_demo_fixture,
            commands::update::check_for_update,
            commands::users::list_local_accounts,
            commands::users::select_account,
            commands::users::get_selected_account,
        ])
        .build(tauri::generate_context!())
        .expect("error while running envarly")
        .run(|_app_handle, event| {
            // Make sure a crash-free shutdown never leaves an other-user
            // hive loaded, even if the frontend never explicitly deselected.
            if let tauri::RunEvent::Exit = event {
                user_hive::unload_active_hive();
            }
        });
}
