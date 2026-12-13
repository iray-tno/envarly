use crate::commands::path::{clean_path, dir_exists, expand_env_vars};
use crate::diagnostics::{self, Diagnostic, DiagnosticsHost};
use crate::model::{EnvVar, UnsupportedEnvValue};
use std::collections::HashMap;

/// The real machine: directories on disk, `%VAR%` from this process.
pub(crate) struct SystemHost;

impl DiagnosticsHost for SystemHost {
    fn path_exists(&self, raw: &str) -> bool {
        dir_exists(&expand_env_vars(clean_path(raw)))
    }
    fn expand_remaining(&self, value: &str) -> String {
        expand_env_vars(value)
    }
}

/// Demo mode: whether a path exists comes from the fixture, keyed by the
/// trimmed entry; anything not listed counts as existing.
struct KnownPathsHost(HashMap<String, bool>);

impl DiagnosticsHost for KnownPathsHost {
    fn path_exists(&self, raw: &str) -> bool {
        self.0.get(raw.trim()).copied().unwrap_or(true)
    }
    fn expand_remaining(&self, value: &str) -> String {
        expand_env_vars(value)
    }
}

/// Diagnoses `vars` as the frontend shows them. `path_exists` replaces the
/// filesystem check (demo mode only).
#[tauri::command]
pub fn diagnose_environment(
    vars: Vec<EnvVar>,
    unsupported: Vec<UnsupportedEnvValue>,
    path_exists: Option<HashMap<String, bool>>,
) -> Vec<Diagnostic> {
    match path_exists {
        Some(known) => diagnostics::diagnose(
            diagnostics::DiagnosticView::Panel,
            &vars,
            &unsupported,
            &KnownPathsHost(known),
        ),
        None => diagnostics::diagnose(
            diagnostics::DiagnosticView::Panel,
            &vars,
            &unsupported,
            &SystemHost,
        ),
    }
}
