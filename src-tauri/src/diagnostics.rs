//! Environment diagnostics: problems in the User / System variables that
//! Windows would trip over, each with an optional staged fix.
//!
//! Pure logic. The filesystem and the process environment come in through
//! [`DiagnosticsHost`], so everything here is testable on any platform. The
//! GUI shows the result (localised by `kind`), and the CLI prints it.

// Only the Windows-only command layer calls into this module outside tests.
#![cfg_attr(not(windows), allow(dead_code))]

use crate::model::{EnvValueKind, EnvVar, UnsupportedEnvValue, VarScope};
use serde::Serialize;
use std::collections::HashSet;

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "lowercase")]
pub enum Severity {
    // Declared most severe first: the derived order sorts attention first.
    Attention,
    Info,
}

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum DiagnosticKind {
    ExpandableStoredAsString,
    UndefinedReference,
    MissingTempDirectory,
    UnsupportedRegistryType,
    InvalidNul,
    WindowsGeneratedOverride,
    MissingPathEntry,
    DuplicatePathEntry,
    SystemReferencesUserVariable,
    CircularReference,
    PathTooLong,
    EffectivePathTooLong,
    EnvironmentBlockTooLarge,
    MalformedPathQuote,
    EmptyPathSegment,
    CrossScopeDuplicatePathEntry,
}

impl DiagnosticKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::ExpandableStoredAsString => "expandable-stored-as-string",
            Self::UndefinedReference => "undefined-reference",
            Self::MissingTempDirectory => "missing-temp-directory",
            Self::UnsupportedRegistryType => "unsupported-registry-type",
            Self::InvalidNul => "invalid-nul",
            Self::WindowsGeneratedOverride => "windows-generated-override",
            Self::MissingPathEntry => "missing-path-entry",
            Self::DuplicatePathEntry => "duplicate-path-entry",
            Self::SystemReferencesUserVariable => "system-references-user-variable",
            Self::CircularReference => "circular-reference",
            Self::PathTooLong => "path-too-long",
            Self::EffectivePathTooLong => "effective-path-too-long",
            Self::EnvironmentBlockTooLarge => "environment-block-too-large",
            Self::MalformedPathQuote => "malformed-path-quote",
            Self::EmptyPathSegment => "empty-path-segment",
            Self::CrossScopeDuplicatePathEntry => "cross-scope-duplicate-path-entry",
        }
    }
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(
    tag = "kind",
    rename_all = "kebab-case",
    rename_all_fields = "camelCase"
)]
pub enum DiagnosticAction {
    SetType { value_kind: EnvValueKind },
    SetValue { value: String },
    Delete,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Diagnostic {
    pub id: String,
    pub kind: DiagnosticKind,
    pub severity: Severity,
    pub name: String,
    pub scope: VarScope,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub action: Option<DiagnosticAction>,
}

impl Diagnostic {
    fn new(kind: DiagnosticKind, severity: Severity, name: &str, scope: &VarScope) -> Self {
        Self {
            id: String::new(),
            kind,
            severity,
            name: name.to_string(),
            scope: scope.clone(),
            detail: None,
            action: None,
        }
    }

    fn detail(mut self, detail: impl Into<String>) -> Self {
        self.detail = Some(detail.into());
        self
    }

    fn action(mut self, action: DiagnosticAction) -> Self {
        self.action = Some(action);
        self
    }

    /// Stable id for dismissing: kind, scope, name and the detail.
    fn with_id(mut self, id_detail: &str) -> Self {
        self.id = format!(
            "{}:{}:{}:{}",
            self.kind.as_str(),
            scope_str(&self.scope),
            self.name,
            id_detail
        );
        self
    }
}

/// What diagnostics need from the machine.
pub trait DiagnosticsHost {
    /// Whether a PATH entry or TEMP value (possibly with remaining `%VAR%`)
    /// names an existing directory.
    fn path_exists(&self, raw: &str) -> bool;
    /// Expands the `%VAR%` references left after registry variables are
    /// resolved, such as `%LOCALAPPDATA%`, which Windows generates itself.
    fn expand_remaining(&self, value: &str) -> String;
}

/// Variables Windows provides itself, so a reference to them resolves
/// without a registry value. Keep in sync with `WINDOWS_BUILTIN` in
/// `src/lib/environmentDiagnostics.ts`.
pub const WINDOWS_BUILTIN: &[&str] = &[
    "ALLUSERSPROFILE",
    "APPDATA",
    "COMPUTERNAME",
    "COMSPEC",
    "HOMEDRIVE",
    "HOMEPATH",
    "LOCALAPPDATA",
    "NUMBER_OF_PROCESSORS",
    "OS",
    "PROCESSOR_ARCHITECTURE",
    "PROGRAMDATA",
    "PROGRAMFILES",
    "PROGRAMFILES(X86)",
    "COMMONPROGRAMFILES",
    "COMMONPROGRAMFILES(X86)",
    "PUBLIC",
    "SYSTEMDRIVE",
    "SYSTEMROOT",
    "TEMP",
    "TMP",
    "USERDOMAIN",
    "USERNAME",
    "USERPROFILE",
    "WINDIR",
];

const WINDOWS_GENERATED: &[&str] = &[
    "APPDATA",
    "COMPUTERNAME",
    "HOMEDRIVE",
    "HOMEPATH",
    "LOCALAPPDATA",
    "USERNAME",
    "USERPROFILE",
    "USERDOMAIN",
];

/// Windows itself writes System `USERNAME=SYSTEM` (the account services run
/// as), so that value is not an override to remove.
fn is_windows_default(var: &EnvVar) -> bool {
    var.scope == VarScope::System
        && upper(&var.name) == "USERNAME"
        && var.value.eq_ignore_ascii_case("SYSTEM")
}

const CONCATENATED: &[&str] = &["PATH", "LIBPATH", "OS2LIBPATH"];

/// setx and many installers cut values at 1,024 or 2,047 characters.
const PATH_VALUE_LIMIT: usize = 2047;
/// Some older programs read only this much of PATH.
const EFFECTIVE_PATH_LIMIT: usize = 4095;
/// A process environment block holds at most 32,767 characters; warn near it.
const ENVIRONMENT_BLOCK_WARNING: usize = 30000;

fn scope_str(scope: &VarScope) -> &'static str {
    match scope {
        VarScope::User => "User",
        VarScope::System => "System",
        VarScope::OtherUser => "OtherUser",
    }
}

fn upper(s: &str) -> String {
    s.to_uppercase()
}

fn is_personal(var: &EnvVar) -> bool {
    var.scope != VarScope::System
}

fn is_path(var: &EnvVar) -> bool {
    upper(&var.name) == "PATH"
}

/// Length as JavaScript counts it (UTF-16 code units), so the limits match
/// what Windows stores.
fn len16(s: &str) -> usize {
    s.encode_utf16().count()
}

/// Calls `on_match(name)` for each `%NAME%` in `value`, left to right, and
/// returns the text with each match replaced by what `on_match` returns
/// (`None` keeps the match). `%%` never matches, like `/%([^%]+)%/g`.
pub(crate) fn replace_references(
    value: &str,
    mut on_match: impl FnMut(&str) -> Option<String>,
) -> String {
    let mut out = String::with_capacity(value.len());
    let mut rest = value;
    while let Some(start) = rest.find('%') {
        out.push_str(&rest[..start]);
        let after = &rest[start + 1..];
        match after.find('%') {
            None => {
                out.push_str(&rest[start..]);
                return out;
            }
            Some(0) => {
                // "%%": the second % may open the next reference.
                out.push('%');
                rest = after;
            }
            Some(end) => {
                let name = &after[..end];
                match on_match(name) {
                    Some(replacement) => out.push_str(&replacement),
                    None => {
                        out.push('%');
                        out.push_str(name);
                        out.push('%');
                    }
                }
                rest = &after[end + 1..];
            }
        }
    }
    out.push_str(rest);
    out
}

/// The distinct `%NAME%` references in `value`, in order of appearance.
fn references(value: &str) -> Vec<String> {
    let mut found: Vec<String> = Vec::new();
    replace_references(value, |name| {
        if !found.iter().any(|existing| existing == name) {
            found.push(name.to_string());
        }
        None
    });
    found
}

/// Replaces each `%NAME%` with that variable's value from `vars`, the
/// personal scope winning over System as Windows does. Names not in `vars`
/// are left as they are.
pub fn expand_with_vars(value: &str, vars: &[EnvVar]) -> String {
    expand_for_scope(value, vars, &VarScope::User)
}

/// Resolve the displayed variables before asking Windows for remaining names.
/// A personal override must not redirect a System PATH entry.
pub fn expand_for_scope(value: &str, vars: &[EnvVar], scope: &VarScope) -> String {
    if !value.contains('%') {
        return value.to_string();
    }
    let lookup = |name: &str| {
        let wanted = upper(name);
        vars.iter()
            .filter(|v| *scope != VarScope::System || v.scope == VarScope::System)
            .filter(|v| upper(&v.name) == wanted)
            .max_by_key(|v| is_personal(v))
            .map(|v| v.value.clone())
    };
    replace_references(value, lookup)
}

/// A PATH entry as the duplicate checks compare it: expanded, trimmed,
/// without a trailing slash, case-insensitive.
pub fn path_key(entry: &str, host: &dyn DiagnosticsHost) -> String {
    let expanded = host.expand_remaining(entry.trim());
    expanded.trim().trim_end_matches(['\\', '/']).to_lowercase()
}

/// The variable a `%NAME%` in `from` reads when Windows builds a new
/// environment: System values are expanded against System only; a personal
/// value sees the personal variable of that name, else the System one, and a
/// personal variable naming itself reads the System one (so a User
/// `PATH=%PATH%;…` gets System PATH, not itself).
fn resolve_reference(vars: &[EnvVar], from: usize, name: &str) -> Option<usize> {
    let wanted = upper(name);
    let named = |v: &EnvVar| upper(&v.name) == wanted;
    let system = vars
        .iter()
        .position(|v| v.scope == VarScope::System && named(v));
    let from_var = &vars[from];
    if from_var.scope == VarScope::System {
        return system;
    }
    if upper(&from_var.name) == wanted {
        return system.or(Some(from));
    }
    vars.iter()
        .position(|v| is_personal(v) && named(v))
        .or(system)
}

fn find_cycle(vars: &[EnvVar], start: usize) -> Option<Vec<usize>> {
    fn walk(
        vars: &[EnvVar],
        start: usize,
        current: usize,
        trail: &mut Vec<usize>,
        visited: &mut HashSet<usize>,
    ) -> bool {
        for reference in references(&vars[current].value) {
            let Some(next) = resolve_reference(vars, current, &reference) else {
                continue;
            };
            if next == start {
                return true;
            }
            if !visited.insert(next) {
                continue;
            }
            trail.push(next);
            if walk(vars, start, next, trail, visited) {
                return true;
            }
            trail.pop();
        }
        false
    }
    let mut trail = vec![start];
    let mut visited = HashSet::new();
    walk(vars, start, start, &mut trail, &mut visited).then_some(trail)
}

/// Variables whose `%NAME%` references lead back to themselves; such values
/// never expand cleanly. One diagnostic per variable on a cycle.
fn circular_references(vars: &[EnvVar]) -> Vec<Diagnostic> {
    (0..vars.len())
        .filter_map(|start| {
            let cycle = find_cycle(vars, start)?;
            let detail = cycle
                .iter()
                .chain(std::iter::once(&start))
                .map(|&i| vars[i].name.as_str())
                .collect::<Vec<_>>()
                .join(" → ");
            let var = &vars[start];
            Some(
                Diagnostic::new(
                    DiagnosticKind::CircularReference,
                    Severity::Attention,
                    &var.name,
                    &var.scope,
                )
                .detail(detail)
                .with_id(""),
            )
        })
        .collect()
}

/// PATH entries with stray or misplaced quotes, and empty `;;` segments.
fn path_shape_problems(vars: &[EnvVar]) -> Vec<Diagnostic> {
    let mut result = Vec::new();
    for var in vars.iter().filter(|v| is_path(v)) {
        let segments: Vec<&str> = var.value.split(';').collect();

        for &entry in &segments {
            let quotes = entry.matches('"').count();
            if quotes == 0 {
                continue;
            }
            let trimmed = entry.trim();
            let wrapped = quotes == 2 && trimmed.starts_with('"') && trimmed.ends_with('"');
            // A quoted entry is fine for Windows itself, but a backslash right
            // before the closing quote reads as an escaped quote in cmd.exe and
            // the C runtime's argument parsing.
            if wrapped && !trimmed.ends_with("\\\"") {
                continue;
            }
            let fixed = segments
                .iter()
                .map(|&segment| {
                    if segment == entry {
                        segment.replace('"', "")
                    } else {
                        segment.to_string()
                    }
                })
                .collect::<Vec<_>>()
                .join(";");
            result.push(
                Diagnostic::new(
                    DiagnosticKind::MalformedPathQuote,
                    Severity::Attention,
                    &var.name,
                    &var.scope,
                )
                .detail(entry)
                .action(DiagnosticAction::SetValue { value: fixed })
                .with_id(entry),
            );
        }

        // One trailing semicolon is common (installers append "dir;") and
        // harmless: the entry list does not show it, so it is not reported
        // on its own.
        let checked = match segments.split_last() {
            Some((&"", rest)) => rest,
            _ => &segments[..],
        };
        if checked.len() > 1 && checked.iter().any(|segment| segment.trim().is_empty()) {
            let cleaned = segments
                .iter()
                .filter(|segment| !segment.trim().is_empty())
                .copied()
                .collect::<Vec<_>>()
                .join(";");
            result.push(
                Diagnostic::new(
                    DiagnosticKind::EmptyPathSegment,
                    Severity::Info,
                    &var.name,
                    &var.scope,
                )
                .action(DiagnosticAction::SetValue { value: cleaned })
                .with_id(""),
            );
        }
    }
    result
}

/// Personal PATH entries System PATH already has: Windows searches System
/// PATH first, so the personal copy is never reached.
fn cross_scope_duplicates(vars: &[EnvVar], host: &dyn DiagnosticsHost) -> Vec<Diagnostic> {
    let system = vars
        .iter()
        .find(|v| v.scope == VarScope::System && is_path(v));
    let personal = vars.iter().find(|v| is_personal(v) && is_path(v));
    let (Some(system), Some(personal)) = (system, personal) else {
        return Vec::new();
    };
    let system_keys: HashSet<String> = system
        .value
        .split(';')
        .filter(|entry| !entry.trim().is_empty())
        .map(|entry| path_key(&expand_for_scope(entry, vars, &system.scope), host))
        .collect();
    let entries: Vec<&str> = personal.value.split(';').collect();
    let keys: Vec<String> = entries
        .iter()
        .map(|entry| path_key(&expand_with_vars(entry, vars), host))
        .collect();
    let mut reported = HashSet::new();
    let mut result = Vec::new();
    for (entry, key) in entries.iter().zip(&keys) {
        if entry.trim().is_empty() || !system_keys.contains(key) || !reported.insert(key) {
            continue;
        }
        let remaining = entries
            .iter()
            .zip(&keys)
            .filter(|(_, candidate)| *candidate != key)
            .map(|(candidate, _)| *candidate)
            .collect::<Vec<_>>()
            .join(";");
        result.push(
            Diagnostic::new(
                DiagnosticKind::CrossScopeDuplicatePathEntry,
                Severity::Info,
                &personal.name,
                &personal.scope,
            )
            .detail(*entry)
            .action(DiagnosticAction::SetValue { value: remaining })
            .with_id(entry),
        );
    }
    result
}

/// A variable a new process receives: the personal one replaces System,
/// except PATH, LIBPATH and OS2LIBPATH, which are System then personal.
struct EffectiveVar<'a> {
    name: &'a str,
    value: String,
    merged: bool,
    /// The variable whose scope owns a diagnostic about this value: the
    /// personal one when merged or overriding.
    owner: &'a EnvVar,
}

fn join_list(first: &str, second: &str) -> String {
    let a = first.trim_end_matches(';');
    let b = second.trim_start_matches(';');
    match (a.is_empty(), b.is_empty()) {
        (true, _) => b.to_string(),
        (_, true) => a.to_string(),
        _ => format!("{a};{b}"),
    }
}

/// How deep `%VAR%` references are followed when expanding; deeper (or
/// circular) references are left as they are.
const EXPANSION_DEPTH: usize = 8;

/// `vars[index]`'s value as a new process sees it: a `REG_EXPAND_SZ` has its
/// `%VAR%` references expanded by Windows' rules (`resolve_reference`), then
/// whatever is left by `host` (e.g. `%LOCALAPPDATA%`); a `REG_SZ` is literal.
fn expanded_value(
    vars: &[EnvVar],
    index: usize,
    host: &dyn DiagnosticsHost,
    depth: usize,
) -> String {
    let var = &vars[index];
    if var.value_kind != EnvValueKind::ExpandString {
        return var.value.clone();
    }
    let replaced = replace_references(&var.value, |name| {
        // Logon values (`USERNAME`, …) come from `host`, not the registry.
        if depth == 0 || WINDOWS_GENERATED.contains(&upper(name).as_str()) {
            return None;
        }
        resolve_reference(vars, index, name).map(|j| expanded_value(vars, j, host, depth - 1))
    });
    host.expand_remaining(&replaced)
}

/// The variables a newly started program gets, by name, expanded: a personal
/// variable replaces the System one, except that PATH (and the other
/// `CONCATENATED` lists) is System's followed by the personal one. Sorted by
/// name. `WINDOWS_GENERATED` names are left out: Windows sets those at logon
/// (`USERNAME`, `USERPROFILE`, …) over whatever the registry holds, so the
/// registry value is not what programs get.
pub fn effective_values(vars: &[EnvVar], host: &dyn DiagnosticsHost) -> Vec<(String, String)> {
    let mut result: Vec<(String, String)> = Vec::new();
    let mut done: Vec<String> = Vec::new();
    for v in vars {
        let key = upper(&v.name);
        if done.contains(&key) || WINDOWS_GENERATED.contains(&key.as_str()) {
            continue;
        }
        let find = |personal: bool| {
            vars.iter()
                .position(|v| is_personal(v) == personal && upper(&v.name) == key)
        };
        let expand = |i: usize| expanded_value(vars, i, host, EXPANSION_DEPTH);
        let (name, value) = match (find(false), find(true)) {
            (Some(s), Some(p)) if CONCATENATED.contains(&key.as_str()) => {
                (&vars[s].name, join_list(&expand(s), &expand(p)))
            }
            (_, Some(p)) => (&vars[p].name, expand(p)),
            (Some(s), None) => (&vars[s].name, expand(s)),
            (None, None) => unreachable!("every name has a variable"),
        };
        result.push((name.clone(), value));
        done.push(key);
    }
    result.sort_by_key(|(name, _)| name.to_lowercase());
    result
}

fn effective_environment(vars: &[EnvVar]) -> Vec<EffectiveVar<'_>> {
    let mut names: Vec<String> = Vec::new();
    for v in vars {
        let key = upper(&v.name);
        if !names.contains(&key) {
            names.push(key);
        }
    }
    let mut result: Vec<EffectiveVar> = names
        .iter()
        .map(|key| {
            let system = vars
                .iter()
                .find(|v| v.scope == VarScope::System && &upper(&v.name) == key);
            let personal = vars
                .iter()
                .find(|v| is_personal(v) && &upper(&v.name) == key);
            match (system, personal) {
                (Some(system), Some(personal)) if CONCATENATED.contains(&key.as_str()) => {
                    EffectiveVar {
                        name: &system.name,
                        value: join_list(&system.value, &personal.value),
                        merged: true,
                        owner: personal,
                    }
                }
                _ => {
                    let winner = personal.or(system).expect("every name has a variable");
                    EffectiveVar {
                        name: &winner.name,
                        value: winner.value.clone(),
                        merged: false,
                        owner: winner,
                    }
                }
            }
        })
        .collect();
    result.sort_by_key(|entry| entry.name.to_lowercase());
    result
}

fn size_limits(vars: &[EnvVar]) -> Vec<Diagnostic> {
    let mut result = Vec::new();
    let expanded_len = |value: &str| len16(&expand_with_vars(value, vars));

    for var in vars.iter().filter(|v| is_path(v)) {
        let length = len16(&var.value).max(expanded_len(&var.value));
        if length <= PATH_VALUE_LIMIT {
            continue;
        }
        result.push(
            Diagnostic::new(
                DiagnosticKind::PathTooLong,
                Severity::Info,
                &var.name,
                &var.scope,
            )
            .detail(length.to_string())
            .with_id(""),
        );
    }

    let effective = effective_environment(vars);
    if let Some(path) = effective
        .iter()
        .find(|entry| entry.merged && upper(entry.name) == "PATH")
    {
        let length = expanded_len(&path.value);
        if length > EFFECTIVE_PATH_LIMIT {
            result.push(
                Diagnostic::new(
                    DiagnosticKind::EffectivePathTooLong,
                    Severity::Info,
                    &path.owner.name,
                    &path.owner.scope,
                )
                .detail(length.to_string())
                .with_id(""),
            );
        }
    }

    // name=value\0 for each variable, plus the final \0.
    let sized: Vec<(&EffectiveVar, usize)> = effective
        .iter()
        .map(|entry| (entry, expanded_len(&entry.value)))
        .collect();
    let total = sized.iter().fold(1, |sum, (entry, length)| {
        sum + len16(entry.name) + length + 2
    });
    if total > ENVIRONMENT_BLOCK_WARNING {
        // The first of the largest, like a strict `>` reduce.
        let largest = sized
            .iter()
            .fold(&sized[0], |a, b| if b.1 > a.1 { b } else { a })
            .0;
        result.push(
            Diagnostic::new(
                DiagnosticKind::EnvironmentBlockTooLarge,
                Severity::Attention,
                &largest.owner.name,
                &largest.owner.scope,
            )
            .detail(total.to_string())
            .with_id(""),
        );
    }
    result
}

fn sort_diagnostics(diagnostics: &mut [Diagnostic]) {
    diagnostics.sort_by(|a, b| {
        a.severity
            .cmp(&b.severity)
            .then_with(|| scope_str(&a.scope).cmp(scope_str(&b.scope)))
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
            .then_with(|| a.name.cmp(&b.name))
            .then_with(|| a.kind.as_str().cmp(b.kind.as_str()))
    });
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum DiagnosticView {
    Panel,
    Doctor,
}

/// Every problem found in `vars` (one personal scope plus System), sorted
/// most severe first, then by scope and name.
pub fn diagnose(
    view: DiagnosticView,
    vars: &[EnvVar],
    unsupported: &[UnsupportedEnvValue],
    host: &dyn DiagnosticsHost,
) -> Vec<Diagnostic> {
    let mut diagnostics = Vec::new();
    let known: HashSet<String> = vars.iter().map(|v| upper(&v.name)).collect();
    let system_names: HashSet<String> = vars
        .iter()
        .filter(|v| v.scope == VarScope::System)
        .map(|v| upper(&v.name))
        .collect();
    // "User" or "OtherUser": whichever personal scope is loaded (switch mode
    // never shows both at once).
    let user_names: HashSet<String> = vars
        .iter()
        .filter(|v| is_personal(v))
        .map(|v| upper(&v.name))
        .collect();
    let resolvable = |name: &str| known.contains(name) || WINDOWS_BUILTIN.contains(&name);

    for var in vars {
        let upper_name = upper(&var.name);
        let refs = references(&var.value);

        if var.value.contains('\0') {
            diagnostics.push(
                Diagnostic::new(
                    DiagnosticKind::InvalidNul,
                    Severity::Attention,
                    &var.name,
                    &var.scope,
                )
                .with_id(""),
            );
        }

        if WINDOWS_GENERATED.contains(&upper_name.as_str()) && !is_windows_default(var) {
            diagnostics.push(
                Diagnostic::new(
                    DiagnosticKind::WindowsGeneratedOverride,
                    Severity::Attention,
                    &var.name,
                    &var.scope,
                )
                .action(DiagnosticAction::Delete)
                .with_id(""),
            );
        }

        for reference in &refs {
            let upper_ref = upper(reference);
            if !resolvable(&upper_ref) {
                diagnostics.push(
                    Diagnostic::new(
                        DiagnosticKind::UndefinedReference,
                        Severity::Attention,
                        &var.name,
                        &var.scope,
                    )
                    .detail(reference)
                    .with_id(reference),
                );
            }
            if var.scope == VarScope::System
                && user_names.contains(&upper_ref)
                && !system_names.contains(&upper_ref)
            {
                diagnostics.push(
                    Diagnostic::new(
                        DiagnosticKind::SystemReferencesUserVariable,
                        Severity::Info,
                        &var.name,
                        &var.scope,
                    )
                    .detail(reference)
                    .with_id(reference),
                );
            }
        }

        if var.value_kind == EnvValueKind::String
            && refs.iter().any(|reference| resolvable(&upper(reference)))
        {
            diagnostics.push(
                Diagnostic::new(
                    DiagnosticKind::ExpandableStoredAsString,
                    Severity::Attention,
                    &var.name,
                    &var.scope,
                )
                .action(DiagnosticAction::SetType {
                    value_kind: EnvValueKind::ExpandString,
                })
                .with_id(""),
            );
        }

        if upper_name == "PATH" {
            diagnostics.extend(path_entry_problems(var, vars, host, view));
        }

        if (upper_name == "TEMP" || upper_name == "TMP") && !host.path_exists(&var.value) {
            diagnostics.push(
                Diagnostic::new(
                    DiagnosticKind::MissingTempDirectory,
                    Severity::Attention,
                    &var.name,
                    &var.scope,
                )
                .detail(var.value.clone())
                .with_id(""),
            );
        }
    }

    diagnostics.extend(circular_references(vars));
    diagnostics.extend(path_shape_problems(vars));
    diagnostics.extend(cross_scope_duplicates(vars, host));
    diagnostics.extend(size_limits(vars));

    for value in unsupported {
        diagnostics.push(
            Diagnostic::new(
                DiagnosticKind::UnsupportedRegistryType,
                Severity::Attention,
                &value.name,
                &value.scope,
            )
            .detail(value.registry_type.clone())
            .with_id(""),
        );
    }

    sort_diagnostics(&mut diagnostics);
    diagnostics
}

fn is_windows_path_alias(entry: &str) -> bool {
    let normalized = entry
        .trim()
        .trim_end_matches(['\\', '/'])
        .to_ascii_lowercase();
    matches!(
        normalized.as_str(),
        r"%systemroot%"
            | r"%systemroot%\system32"
            | r"%systemroot%\system32\wbem"
            | r"%systemroot%\system32\windowspowershell\v1.0"
            | r"%systemroot%\system32\openssh"
    )
}

/// Duplicate and missing entries within one PATH variable.
fn path_entry_problems(
    var: &EnvVar,
    vars: &[EnvVar],
    host: &dyn DiagnosticsHost,
    view: DiagnosticView,
) -> Vec<Diagnostic> {
    let mut result = Vec::new();
    let entries: Vec<&str> = var
        .value
        .split(';')
        .filter(|entry| !entry.trim().is_empty())
        .collect();
    let targets: Vec<String> = entries
        .iter()
        .map(|entry| expand_for_scope(entry.trim(), vars, &var.scope))
        .collect();
    let keys: Vec<String> = targets
        .iter()
        .map(|target| path_key(target, host))
        .collect();

    // Some System PATHs contain both the literal Windows directory and
    // its %SystemRoot% spelling. In the panel, keep one of each spelling
    // even when staging cleanup of an unrelated duplicate. Doctor remains exhaustive.
    let mut literal_paths = HashSet::new();
    if view == DiagnosticView::Panel && var.scope == VarScope::System {
        for (entry, key) in entries.iter().zip(&keys) {
            if !entry.contains('%') {
                literal_paths.insert(key);
            }
        }
    }
    let mut seen = HashSet::new();
    let mut deduplicated = Vec::new();
    let mut duplicates: Vec<&str> = Vec::new();
    for (&entry, key) in entries.iter().zip(&keys) {
        let windows_alias = literal_paths.contains(key) && is_windows_path_alias(entry);
        if seen.insert((key, windows_alias)) {
            deduplicated.push(entry);
        } else if !duplicates.contains(&entry) {
            duplicates.push(entry);
        }
    }
    let deduplicated = deduplicated.join(";");
    for entry in duplicates {
        result.push(
            Diagnostic::new(
                DiagnosticKind::DuplicatePathEntry,
                Severity::Info,
                &var.name,
                &var.scope,
            )
            .detail(entry)
            .action(DiagnosticAction::SetValue {
                value: deduplicated.clone(),
            })
            .with_id(entry),
        );
    }

    let mut checked = HashSet::new();
    for ((&entry, key), target) in entries.iter().zip(&keys).zip(&targets) {
        if !checked.insert(key) || host.path_exists(target) {
            continue;
        }
        let remaining = entries
            .iter()
            .zip(&keys)
            .filter(|(_, candidate)| *candidate != key)
            .map(|(candidate, _)| *candidate)
            .collect::<Vec<_>>()
            .join(";");
        result.push(
            Diagnostic::new(
                DiagnosticKind::MissingPathEntry,
                Severity::Info,
                &var.name,
                &var.scope,
            )
            .detail(entry)
            .action(DiagnosticAction::SetValue { value: remaining })
            .with_id(entry),
        );
    }
    result
}

/// The GUI's English messages, so the CLI prints the same wording.
fn english_templates() -> &'static serde_json::Value {
    &crate::en_locale::en_locale()["diagnostics"]["kind"]
}

/// The diagnostic's English message, without the variable name, e.g.
/// "contains a duplicate PATH entry: C:\bin".
pub fn message_en(diagnostic: &Diagnostic) -> String {
    let template = english_templates()[diagnostic.kind.as_str()]
        .as_str()
        .unwrap_or(diagnostic.kind.as_str());
    template.replace("{{detail}}", diagnostic.detail.as_deref().unwrap_or(""))
}

/// One line per diagnostic, then a summary, for `envarly doctor`.
pub fn format_text(diagnostics: &[Diagnostic]) -> String {
    if diagnostics.is_empty() {
        return "No environment issues found.\n".to_string();
    }
    let mut out = String::new();
    for d in diagnostics {
        let severity = match d.severity {
            Severity::Attention => "attention",
            Severity::Info => "info     ",
        };
        out.push_str(&format!(
            "{severity} [{}] {} {}\n",
            scope_str(&d.scope),
            d.name,
            message_en(d)
        ));
    }
    let attention = diagnostics
        .iter()
        .filter(|d| d.severity == Severity::Attention)
        .count();
    let plural = if diagnostics.len() == 1 { "" } else { "s" };
    out.push_str(&format!(
        "\n{} issue{plural} found, {attention} needing attention.\n",
        diagnostics.len()
    ));
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    /// Every path exists unless listed in `missing`; `%NAME%` expands from
    /// `builtins`.
    #[derive(Default)]
    struct FakeHost {
        missing: Vec<&'static str>,
        builtins: HashMap<&'static str, &'static str>,
    }

    impl DiagnosticsHost for FakeHost {
        fn path_exists(&self, raw: &str) -> bool {
            !self.missing.contains(&raw.trim())
        }
        fn expand_remaining(&self, value: &str) -> String {
            replace_references(value, |name| {
                self.builtins
                    .get(upper(name).as_str())
                    .map(|v| v.to_string())
            })
        }
    }

    fn var(name: &str, value: &str, scope: VarScope, kind: EnvValueKind) -> EnvVar {
        EnvVar {
            name: name.into(),
            value: value.into(),
            scope,
            value_kind: kind,
            list_separator: None,
        }
    }
    fn user(name: &str, value: &str) -> EnvVar {
        var(name, value, VarScope::User, EnvValueKind::String)
    }
    fn user_x(name: &str, value: &str) -> EnvVar {
        var(name, value, VarScope::User, EnvValueKind::ExpandString)
    }
    fn system(name: &str, value: &str) -> EnvVar {
        var(name, value, VarScope::System, EnvValueKind::String)
    }
    fn system_x(name: &str, value: &str) -> EnvVar {
        var(name, value, VarScope::System, EnvValueKind::ExpandString)
    }

    fn run(vars: &[EnvVar]) -> Vec<Diagnostic> {
        diagnose(DiagnosticView::Doctor, vars, &[], &FakeHost::default())
    }
    fn of_kind(vars: &[EnvVar], kind: DiagnosticKind) -> Vec<Diagnostic> {
        run(vars).into_iter().filter(|d| d.kind == kind).collect()
    }
    fn set_value(value: &str) -> Option<DiagnosticAction> {
        Some(DiagnosticAction::SetValue {
            value: value.into(),
        })
    }

    #[test]
    fn healthy_plain_variable_has_nothing() {
        assert_eq!(run(&[user("JAVA_HOME", r"C:\jdk")]), vec![]);
    }

    #[test]
    fn string_with_defined_reference_should_be_expandable() {
        let found = of_kind(
            &[user("TOOLS", r"%USERPROFILE%\tools")],
            DiagnosticKind::ExpandableStoredAsString,
        );
        assert_eq!(found.len(), 1);
        assert_eq!(
            found[0].action,
            Some(DiagnosticAction::SetType {
                value_kind: EnvValueKind::ExpandString
            })
        );
    }

    #[test]
    fn undefined_reference() {
        let found = of_kind(
            &[user_x("TOOLS", r"%MISSING_SDK%\bin")],
            DiagnosticKind::UndefinedReference,
        );
        assert_eq!(found[0].detail.as_deref(), Some("MISSING_SDK"));
    }

    #[test]
    fn windows_generated_override_offers_delete() {
        let found = of_kind(
            &[user("USERPROFILE", r"D:\Users\me")],
            DiagnosticKind::WindowsGeneratedOverride,
        );
        assert_eq!(found[0].action, Some(DiagnosticAction::Delete));
    }

    #[test]
    fn windows_default_system_username_is_not_an_override() {
        let kind = DiagnosticKind::WindowsGeneratedOverride;
        assert_eq!(of_kind(&[system("USERNAME", "SYSTEM")], kind), vec![]);
        assert_eq!(of_kind(&[user("USERNAME", "SYSTEM")], kind).len(), 1);
        assert_eq!(of_kind(&[system("USERNAME", "me")], kind).len(), 1);
    }

    #[test]
    fn unsupported_registry_values() {
        let unsupported = [UnsupportedEnvValue {
            name: "BINARY".into(),
            scope: VarScope::User,
            registry_type: "REG_BINARY".into(),
        }];
        let found = diagnose(
            DiagnosticView::Doctor,
            &[user("OK", "value")],
            &unsupported,
            &FakeHost::default(),
        );
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].kind, DiagnosticKind::UnsupportedRegistryType);
        assert_eq!(found[0].name, "BINARY");
        assert_eq!(found[0].detail.as_deref(), Some("REG_BINARY"));
    }

    #[test]
    fn duplicate_path_entries_with_cleanup() {
        let found = of_kind(
            &[user_x("Path", r"C:\bin;C:\tools;c:\BIN")],
            DiagnosticKind::DuplicatePathEntry,
        );
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].action, set_value(r"C:\bin;C:\tools"));
    }

    #[test]
    fn panel_preserves_windows_alias_pairs_when_cleaning_other_duplicates() {
        let host = FakeHost {
            builtins: HashMap::from([("SYSTEMROOT", r"D:\Win")]),
            ..Default::default()
        };
        let pairs = r"D:\Win;%SystemRoot%;%SYSTEMROOT%\system32\;d:\win\System32;D:\Win\System32\Wbem;%SystemRoot%\system32\wbem;D:\Win\System32\OpenSSH;%SystemRoot%\system32\openssh;D:\Win\System32\WindowsPowerShell\v1.0;%SystemRoot%\system32\WindowsPowerShell\v1.0\";
        let duplicates = |view, var| {
            diagnose(view, &[var], &[], &host)
                .into_iter()
                .filter(|d| d.kind == DiagnosticKind::DuplicatePathEntry)
                .collect::<Vec<_>>()
        };
        let panel = DiagnosticView::Panel;
        assert!(duplicates(panel, system_x("Path", pairs)).is_empty());
        assert_eq!(
            duplicates(DiagnosticView::Doctor, system_x("Path", pairs)).len(),
            5
        );
        assert_eq!(duplicates(panel, user_x("Path", pairs)).len(), 5);
        let path = format!(r"{pairs};C:\tools;c:\TOOLS;%SystemRoot%\system32");
        let found = duplicates(panel, system_x("Path", &path));
        assert_eq!(found.len(), 2);
        assert_eq!(found[0].action, set_value(&format!(r"{pairs};C:\tools")));
        assert_eq!(
            duplicates(
                panel,
                system_x("Path", r"D:\Win\custom;%SystemRoot%\custom")
            )
            .len(),
            1
        );
    }

    #[test]
    fn duplicate_path_entries_compare_expanded() {
        let host = FakeHost {
            builtins: HashMap::from([("LOCALAPPDATA", r"C:\Users\me\AppData\Local")]),
            ..Default::default()
        };
        let vars = [
            user("TOOLS", r"D:\tools"),
            user_x(
                "Path",
                r"%LOCALAPPDATA%\agy\bin;%TOOLS%\bin;C:\Users\me\AppData\Local\agy\bin\;d:\TOOLS\bin",
            ),
        ];
        let found: Vec<_> = diagnose(DiagnosticView::Doctor, &vars, &[], &host)
            .into_iter()
            .filter(|d| d.kind == DiagnosticKind::DuplicatePathEntry)
            .collect();
        let details: Vec<_> = found.iter().map(|d| d.detail.as_deref().unwrap()).collect();
        assert_eq!(
            details,
            [r"C:\Users\me\AppData\Local\agy\bin\", r"d:\TOOLS\bin"]
        );
        // The first spelling is kept.
        assert_eq!(
            found[0].action,
            set_value(r"%LOCALAPPDATA%\agy\bin;%TOOLS%\bin")
        );
    }

    #[test]
    fn path_checks_use_displayed_values_and_keep_the_original_entry_for_fixes() {
        let vars = [
            system("GIT_HOME", r"D:\Git"),
            user("GIT_HOME", r"D:\old"),
            system_x("Path", r"%git_home%\bin"),
            user_x("Path", r"%git_home%\bin;C:\keep"),
        ];
        let host = FakeHost {
            missing: vec![r"%git_home%\bin", r"D:\old\bin"],
            ..Default::default()
        };
        for view in [DiagnosticView::Panel, DiagnosticView::Doctor] {
            let missing: Vec<_> = diagnose(view, &vars, &[], &host)
                .into_iter()
                .filter(|d| d.kind == DiagnosticKind::MissingPathEntry)
                .collect();
            assert_eq!(missing.len(), 1);
            assert_eq!(missing[0].scope, VarScope::User);
            assert_eq!(missing[0].detail.as_deref(), Some(r"%git_home%\bin"));
            assert_eq!(missing[0].action, set_value(r"C:\keep"));
        }
    }

    #[test]
    fn missing_path_and_temp_directories() {
        let host = FakeHost {
            missing: vec![r"C:\missing", r"C:\missing-temp"],
            ..Default::default()
        };
        let vars = [
            user_x("Path", r"C:\Windows;C:\missing"),
            user_x("TEMP", r"C:\missing-temp"),
        ];
        let found = diagnose(DiagnosticView::Doctor, &vars, &[], &host);
        let missing: Vec<_> = found
            .iter()
            .filter(|d| d.kind == DiagnosticKind::MissingPathEntry)
            .collect();
        assert_eq!(missing.len(), 1);
        assert_eq!(missing[0].detail.as_deref(), Some(r"C:\missing"));
        assert_eq!(missing[0].action, set_value(r"C:\Windows"));
        assert!(found
            .iter()
            .any(|d| d.kind == DiagnosticKind::MissingTempDirectory));
    }

    #[test]
    fn system_reference_to_user_only_variable() {
        let found = of_kind(
            &[
                user("SDK_HOME", r"C:\sdk"),
                system_x("TOOLS", r"%SDK_HOME%\bin"),
            ],
            DiagnosticKind::SystemReferencesUserVariable,
        );
        assert_eq!(found[0].detail.as_deref(), Some("SDK_HOME"));
    }

    #[test]
    fn each_variable_on_a_cycle_is_reported() {
        let found = of_kind(
            &[user_x("A", r"%B%\x"), user_x("B", "%A%")],
            DiagnosticKind::CircularReference,
        );
        let got: Vec<_> = found
            .iter()
            .map(|d| (d.name.as_str(), d.detail.as_deref().unwrap()))
            .collect();
        assert_eq!(got, [("A", "A → B → A"), ("B", "B → A → B")]);
    }

    #[test]
    fn self_reference_is_a_cycle() {
        let found = of_kind(
            &[system_x("FOO", "%FOO%;bar")],
            DiagnosticKind::CircularReference,
        );
        assert_eq!(found.len(), 1);
    }

    #[test]
    fn user_path_extending_system_path_is_not_a_cycle() {
        let found = of_kind(
            &[
                user_x("PATH", r"%PATH%;C:\mine"),
                system_x("PATH", r"C:\Windows"),
            ],
            DiagnosticKind::CircularReference,
        );
        assert_eq!(found, vec![]);
    }

    #[test]
    fn stray_quotes_and_backslash_before_closing_quote() {
        let found = of_kind(
            &[user(
                "PATH",
                r#"C:\ok;"C:\Program Files\Tool\";"C:\fine";C:\half""#,
            )],
            DiagnosticKind::MalformedPathQuote,
        );
        let details: Vec<_> = found.iter().map(|d| d.detail.as_deref().unwrap()).collect();
        assert_eq!(details, [r#""C:\Program Files\Tool\""#, r#"C:\half""#]);
        assert_eq!(
            found[0].action,
            set_value(r#"C:\ok;C:\Program Files\Tool\;"C:\fine";C:\half""#)
        );
    }

    #[test]
    fn empty_segments_reported_once() {
        let found = of_kind(
            &[user("PATH", r";C:\a;; ;C:\b;")],
            DiagnosticKind::EmptyPathSegment,
        );
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].action, set_value(r"C:\a;C:\b"));
    }

    #[test]
    fn lone_trailing_semicolon_is_not_reported() {
        assert_eq!(
            of_kind(
                &[user("PATH", r"C:\a;C:\b;")],
                DiagnosticKind::EmptyPathSegment
            ),
            vec![]
        );
        assert_eq!(
            of_kind(&[user("PATH", r"C:\a;")], DiagnosticKind::EmptyPathSegment),
            vec![]
        );
        let doubled = of_kind(
            &[user("PATH", r"C:\a;C:\b;;")],
            DiagnosticKind::EmptyPathSegment,
        );
        assert_eq!(doubled.len(), 1);
        assert_eq!(doubled[0].action, set_value(r"C:\a;C:\b"));
    }

    #[test]
    fn user_entries_system_path_already_has() {
        let found = of_kind(
            &[
                user("Path", r"C:\Tools\;C:\Mine;c:\other"),
                system("Path", r"C:\tools;C:\Other"),
            ],
            DiagnosticKind::CrossScopeDuplicatePathEntry,
        );
        let got: Vec<_> = found
            .iter()
            .map(|d| (d.scope.clone(), d.detail.as_deref().unwrap()))
            .collect();
        assert_eq!(
            got,
            [
                (VarScope::User, r"C:\Tools\"),
                (VarScope::User, r"c:\other")
            ]
        );
        assert_eq!(found[0].action, set_value(r"C:\Mine;c:\other"));
    }

    fn long_path(count: usize, prefix: &str) -> String {
        (0..count)
            .map(|i| format!(r"C:\{prefix}{i:04}"))
            .collect::<Vec<_>>()
            .join(";")
    }

    #[test]
    fn path_value_over_limit_counts_expansion() {
        let big = "x".repeat(2100);
        let found = of_kind(
            &[user_x("PATH", "%BIG%"), user("BIG", &big)],
            DiagnosticKind::PathTooLong,
        );
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].name, "PATH");
        assert_eq!(found[0].detail.as_deref(), Some("2100"));
    }

    #[test]
    fn effective_path_over_limit() {
        let sys = long_path(250, "s");
        let usr = long_path(250, "u");
        let found = of_kind(
            &[system("PATH", &sys), user("PATH", &usr)],
            DiagnosticKind::EffectivePathTooLong,
        );
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].scope, VarScope::User);
        let expected = (sys.len() + 1 + usr.len()).to_string();
        assert_eq!(found[0].detail.as_deref(), Some(expected.as_str()));
    }

    #[test]
    fn environment_block_near_limit_names_largest() {
        let huge = "x".repeat(30000);
        let found = of_kind(
            &[user("HUGE", &huge), system("SMALL", "y")],
            DiagnosticKind::EnvironmentBlockTooLarge,
        );
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].name, "HUGE");
        assert_eq!(found[0].severity, Severity::Attention);
    }

    #[test]
    fn sorted_attention_first_then_scope_and_name() {
        let found = run(&[
            user("Path", r"C:\a;C:\a"),
            user("USERPROFILE", r"D:\me"),
            system("COMPUTERNAME", "x"),
        ]);
        let got: Vec<_> = found.iter().map(|d| (d.kind, d.name.as_str())).collect();
        assert_eq!(
            got,
            [
                (DiagnosticKind::WindowsGeneratedOverride, "COMPUTERNAME"),
                (DiagnosticKind::WindowsGeneratedOverride, "USERPROFILE"),
                (DiagnosticKind::DuplicatePathEntry, "Path"),
            ]
        );
    }

    #[test]
    fn serializes_like_the_frontend_type() {
        let found = of_kind(
            &[user("TOOLS", r"%USERPROFILE%\tools")],
            DiagnosticKind::ExpandableStoredAsString,
        );
        assert_eq!(
            serde_json::to_value(&found[0]).unwrap(),
            serde_json::json!({
                "id": "expandable-stored-as-string:User:TOOLS:",
                "kind": "expandable-stored-as-string",
                "severity": "attention",
                "name": "TOOLS",
                "scope": "User",
                "action": { "kind": "set-type", "valueKind": "ExpandString" }
            })
        );
        let delete = serde_json::to_value(DiagnosticAction::Delete).unwrap();
        assert_eq!(delete, serde_json::json!({ "kind": "delete" }));
    }

    #[test]
    fn every_kind_has_an_english_message() {
        use DiagnosticKind::*;
        for kind in [
            ExpandableStoredAsString,
            UndefinedReference,
            MissingTempDirectory,
            UnsupportedRegistryType,
            InvalidNul,
            WindowsGeneratedOverride,
            MissingPathEntry,
            DuplicatePathEntry,
            SystemReferencesUserVariable,
            CircularReference,
            PathTooLong,
            EffectivePathTooLong,
            EnvironmentBlockTooLarge,
            MalformedPathQuote,
            EmptyPathSegment,
            CrossScopeDuplicatePathEntry,
        ] {
            assert!(
                english_templates()[kind.as_str()].is_string(),
                "en.json has no diagnostics.kind.{}",
                kind.as_str()
            );
        }
    }

    #[test]
    fn text_report_lists_each_issue_and_a_summary() {
        let found = run(&[user("Path", r"C:\a;C:\a"), system("USERNAME", "me")]);
        assert_eq!(
            format_text(&found),
            "attention [System] USERNAME is normally generated by Windows but is overridden in the Environment registry key.\n\
             info      [User] Path contains a duplicate PATH entry: C:\\a\n\
             \n2 issues found, 1 needing attention.\n"
        );
        assert_eq!(format_text(&[]), "No environment issues found.\n");
    }

    #[test]
    fn expand_with_vars_prefers_personal_and_keeps_unknown() {
        let vars = [system("A", "sys"), user("a", "usr")];
        assert_eq!(expand_with_vars("%A%-%B%-%%A%", &vars), "usr-%B%-%usr");
    }

    // ── effective_values ───────────────────────────────────────────────

    fn effective(vars: &[EnvVar]) -> Vec<(String, String)> {
        let host = FakeHost {
            builtins: HashMap::from([("LOCALAPPDATA", r"C:\Users\me\AppData\Local")]),
            ..FakeHost::default()
        };
        effective_values(vars, &host)
    }

    fn pair(name: &str, value: &str) -> (String, String) {
        (name.to_string(), value.to_string())
    }

    #[test]
    fn effective_values_let_personal_win_and_join_path() {
        let vars = [
            system("Path", r"C:\sys;"),
            user("PATH", r"C:\usr"),
            system("EDITOR", "notepad"),
            user("editor", "code"),
            system("OnlySys", "1"),
        ];
        assert_eq!(
            effective(&vars),
            vec![
                pair("editor", "code"),
                pair("OnlySys", "1"),
                pair("Path", r"C:\sys;C:\usr"),
            ]
        );
    }

    #[test]
    fn effective_values_expand_like_windows() {
        let vars = [
            system_x("Path", r"%TOOLS%\bin"),
            system("TOOLS", r"C:\sys-tools"),
            user("TOOLS", r"C:\my-tools"),
            user_x("JAVA_HOME", r"%LOCALAPPDATA%\jdk"),
            user_x("JAVA_BIN", r"%JAVA_HOME%\bin"),
            user("LITERAL", r"%JAVA_HOME%"),
        ];
        assert_eq!(
            effective(&vars),
            vec![
                pair("JAVA_BIN", r"C:\Users\me\AppData\Local\jdk\bin"),
                pair("JAVA_HOME", r"C:\Users\me\AppData\Local\jdk"),
                // REG_SZ: not expanded.
                pair("LITERAL", "%JAVA_HOME%"),
                // System values see System variables only.
                pair("Path", r"C:\sys-tools\bin"),
                pair("TOOLS", r"C:\my-tools"),
            ]
        );
    }

    #[test]
    fn effective_values_resolve_personal_path_self_reference_to_system() {
        let vars = [system("Path", r"C:\sys"), user_x("Path", r"%PATH%;C:\usr")];
        assert_eq!(
            effective(&vars),
            vec![pair("Path", r"C:\sys;C:\sys;C:\usr")]
        );
    }

    #[test]
    fn effective_values_leave_out_what_windows_sets_at_logon() {
        let vars = [
            system("USERNAME", "SYSTEM"),
            user("UserProfile", r"C:\elsewhere"),
            user("KEEP", "1"),
        ];
        assert_eq!(effective(&vars), vec![pair("KEEP", "1")]);

        let vars = [
            system("USERNAME", "SYSTEM"),
            user_x("MINE", r"%LOCALAPPDATA%\%USERNAME%"),
        ];
        // %USERNAME% is left to the host (here: unknown), not read from the
        // registry's System USERNAME=SYSTEM.
        assert_eq!(
            effective(&vars),
            vec![pair("MINE", r"C:\Users\me\AppData\Local\%USERNAME%")]
        );
    }

    #[test]
    fn effective_values_stop_on_circular_references() {
        let vars = [user_x("A", "%B%"), user_x("B", "%A%")];
        let values = effective(&vars);
        assert_eq!(values.len(), 2);
        assert!(values.iter().all(|(_, v)| v == "%A%" || v == "%B%"));
    }
}
