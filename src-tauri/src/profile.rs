//! `envarly profile`: named sets of variable changes for one terminal.
//!
//! A profile is a plain TOML file in `%APPDATA%\Envarly\profiles\` (or
//! `%ENVARLY_PROFILES_DIR%`). `profile use` prints shell statements that
//! apply it to the terminal they are evaluated in; nothing is written to the
//! registry, and closing the terminal discards it.
//!
//! So that a profile can be undone, and so that switching between profiles
//! never stacks PATH entries, `use` also records in the shell what it
//! replaced:
//!
//! - `ENVARLY_PROFILE`: the profile in effect.
//! - `ENVARLY_PROFILE_VARS`: the variables it manages, `;`-separated.
//! - `ENVARLY_PROFILE_OLD_<NAME>`: each managed variable's value before the
//!   profile, absent if the variable was not set.
//!
//! Planning is pure: the caller passes the terminal's environment as a
//! lookup, so everything here is tested on any OS.
#![cfg_attr(not(windows), allow(dead_code))]

use crate::error::EnvarlyError;
use crate::path_edit;
use serde::Deserialize;
use std::path::{Path, PathBuf};

pub const ACTIVE_VAR: &str = "ENVARLY_PROFILE";
pub const VARS_VAR: &str = "ENVARLY_PROFILE_VARS";
const OLD_PREFIX: &str = "ENVARLY_PROFILE_OLD_";

/// A profile file. Unknown keys are refused so that a typo such as
/// `[paths]` fails loudly instead of silently doing nothing.
#[derive(Debug, Default, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Profile {
    #[serde(default)]
    pub description: Option<String>,
    /// Variables to remove from the terminal.
    #[serde(default)]
    pub unset: Vec<String>,
    /// Variables to set. Values may refer to the terminal's variables as
    /// `%NAME%`, expanded with the values from before the profile.
    #[serde(default)]
    pub set: std::collections::BTreeMap<String, String>,
    #[serde(default)]
    pub path: PathOps,
}

/// Entry edits on PATH. Entries may use `%NAME%`, expanded after `set`, so
/// `%JAVA_HOME%\bin` follows the profile's own `JAVA_HOME`. Entries compare
/// trimmed, without a trailing slash and ignoring case.
#[derive(Debug, Default, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct PathOps {
    /// Put first, in this order; an entry already present moves to the front.
    #[serde(default)]
    pub prepend: Vec<String>,
    /// Put last, in this order, unless already present.
    #[serde(default)]
    pub append: Vec<String>,
    /// Take out every matching entry.
    #[serde(default)]
    pub remove: Vec<String>,
}

impl PathOps {
    fn is_empty(&self) -> bool {
        self.prepend.is_empty() && self.append.is_empty() && self.remove.is_empty()
    }
}

/// A profile name: it becomes a file name, so letters, digits, `.`, `_` and
/// `-` only, starting with a letter or digit.
pub fn check_name(name: &str) -> Result<(), EnvarlyError> {
    let ok = name.len() <= 64
        && name
            .chars()
            .next()
            .is_some_and(|c| c.is_ascii_alphanumeric())
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'));
    if ok {
        Ok(())
    } else {
        Err(EnvarlyError::InvalidInput(format!(
            "{name:?} is not a valid profile name: use letters, digits, '.', '_' and '-', \
             starting with a letter or digit"
        )))
    }
}

pub fn check_var_name(name: &str) -> Result<(), EnvarlyError> {
    let bad = |why: &str| {
        Err(EnvarlyError::InvalidInput(format!(
            "variable {name:?} {why}"
        )))
    };
    if name.is_empty() || name.contains(['=', ';', '\0']) {
        return bad("is not a valid name");
    }
    if name.eq_ignore_ascii_case("PATH") {
        return bad("is changed with [path] prepend/append/remove, not set or unset");
    }
    if name.to_ascii_uppercase().starts_with(ACTIVE_VAR) {
        return bad("is Envarly's own record of the active profile");
    }
    Ok(())
}

/// Parses and checks a profile file.
pub fn parse(text: &str) -> Result<Profile, EnvarlyError> {
    let profile: Profile = toml::from_str(text).map_err(|e| {
        let line = e
            .span()
            .map(|s| text.get(..s.start).unwrap_or(text).matches('\n').count() + 1);
        let message = e.message().trim_end();
        EnvarlyError::InvalidInput(match line {
            Some(line) => format!("line {line}: {message}"),
            None => message.to_string(),
        })
    })?;
    for name in profile.set.keys().chain(&profile.unset) {
        check_var_name(name)?;
    }
    for name in &profile.unset {
        if profile.set.keys().any(|s| s.eq_ignore_ascii_case(name)) {
            return Err(EnvarlyError::InvalidInput(format!(
                "variable {name:?} is both set and unset"
            )));
        }
    }
    let entries = profile
        .path
        .prepend
        .iter()
        .chain(&profile.path.append)
        .chain(&profile.path.remove);
    for entry in entries {
        path_edit::parse_dir(entry)?;
    }
    Ok(profile)
}

/// One variable `use` or `off` changes in the terminal.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Change {
    pub name: String,
    /// The terminal's value now.
    pub old: Option<String>,
    /// The value after the statements run; `None` removes the variable.
    pub new: Option<String>,
}

/// What `use` or `off` does to a terminal.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct Plan {
    /// Variables the user sees change.
    pub changes: Vec<Change>,
    /// Envarly's record of the active profile (`ENVARLY_PROFILE*`).
    pub record: Vec<(String, Option<String>)>,
    /// Variables the shell cannot take, and why. They are left alone.
    pub skipped: Vec<(String, &'static str)>,
}

impl Plan {
    /// Every statement the script needs: changes first, then the record.
    pub fn statements(&self) -> Vec<(String, Option<String>)> {
        self.changes
            .iter()
            .map(|c| (c.name.clone(), c.new.clone()))
            .chain(self.record.iter().cloned())
            .collect()
    }
}

/// The terminal's environment: a variable's value, names ignoring case.
pub type Lookup<'a> = &'a dyn Fn(&str) -> Option<String>;

/// Whether a shell can take `name=value`, and why not
/// (`shell_sync::skip_reason`); `None` checks nothing.
pub type CanSet<'a> = &'a dyn Fn(&str, &str) -> Option<&'static str>;

fn old_var(name: &str) -> String {
    format!("{OLD_PREFIX}{}", name.to_ascii_uppercase())
}

/// The variables the active profile manages, from `ENVARLY_PROFILE_VARS`.
fn managed(current: Lookup) -> Vec<String> {
    current(VARS_VAR)
        .map(|v| {
            v.split(';')
                .filter(|n| !n.is_empty())
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default()
}

fn contains(names: &[String], name: &str) -> bool {
    names.iter().any(|n| n.eq_ignore_ascii_case(name))
}

/// The terminal as it was before the active profile, if any: a managed
/// variable reads its recorded old value.
fn before_profile<'a>(
    current: Lookup<'a>,
    managed: &'a [String],
) -> impl Fn(&str) -> Option<String> + 'a {
    move |name: &str| {
        if contains(managed, name) {
            current(&old_var(name))
        } else {
            current(name)
        }
    }
}

fn entry_key(entry: &str) -> String {
    entry.trim().trim_end_matches(['\\', '/']).to_lowercase()
}

fn expand(value: &str, lookup: &dyn Fn(&str) -> Option<String>) -> String {
    crate::diagnostics::replace_references(value, lookup)
}

/// PATH after `ops`: removals, then prepends (moving an entry already
/// there), then appends (skipping one already there). An entry listed in
/// `remove` is never added. Blank segments are dropped.
fn apply_path(
    current: Option<&str>,
    ops: &PathOps,
    lookup: &dyn Fn(&str) -> Option<String>,
) -> String {
    let expanded = |list: &[String]| -> Vec<String> {
        list.iter()
            .map(|e| {
                expand(
                    &path_edit::parse_dir(e).unwrap_or_else(|_| e.clone()),
                    lookup,
                )
            })
            .collect()
    };
    let (prepend, append) = (expanded(&ops.prepend), expanded(&ops.append));
    let removed: Vec<String> = expanded(&ops.remove).iter().map(|e| entry_key(e)).collect();
    let moved: Vec<String> = prepend.iter().map(|e| entry_key(e)).collect();

    // Entries already there keep their order, duplicates included: the
    // profile changes only what it names.
    let add = |entries: &mut Vec<String>, e: &str| {
        let key = entry_key(e);
        if !removed.contains(&key) && !entries.iter().any(|x| entry_key(x) == key) {
            entries.push(e.to_string());
        }
    };
    let mut entries: Vec<String> = Vec::new();
    for e in &prepend {
        add(&mut entries, e);
    }
    for e in path_edit::entries(current.unwrap_or("")) {
        let key = entry_key(e);
        if !moved.contains(&key) && !removed.contains(&key) {
            entries.push(e.to_string());
        }
    }
    for e in &append {
        add(&mut entries, e);
    }
    entries.join(";")
}

/// What `profile use <name>` does in a terminal whose environment is
/// `current`. A profile already in effect is undone first, so its changes
/// do not stack with this one's.
pub fn plan_use(name: &str, profile: &Profile, current: Lookup, can_set: CanSet) -> Plan {
    let previously = managed(current);
    let base = before_profile(current, &previously);

    // The profile's values, in the order the file gives them.
    let mut targets: Vec<(String, Option<String>)> = Vec::new();
    for (var, value) in &profile.set {
        targets.push((var.clone(), Some(expand(value, &base))));
    }
    for var in &profile.unset {
        targets.push((var.clone(), None));
    }
    if !profile.path.is_empty() {
        let after_set = |n: &str| {
            targets
                .iter()
                .find(|(t, _)| t.eq_ignore_ascii_case(n))
                .map(|(_, v)| v.clone())
                .unwrap_or_else(|| base(n))
        };
        let path = apply_path(base("PATH").as_deref(), &profile.path, &after_set);
        targets.push(("PATH".to_string(), Some(path)));
    }

    let mut plan = Plan::default();
    let mut now_managed = Vec::new();
    for (var, new) in &targets {
        let old = base(var);
        let reason = can_set(var, new.as_deref().unwrap_or(""))
            .or_else(|| can_set(&old_var(var), old.as_deref().unwrap_or("")));
        if let Some(reason) = reason {
            plan.skipped.push((var.clone(), reason));
            continue;
        }
        now_managed.push(var.clone());
        push_change(&mut plan, var, current(var), new.clone());
    }
    // A variable the previous profile changed and this one does not goes back.
    for var in &previously {
        if !contains(&now_managed, var) {
            push_change(&mut plan, var, current(var), base(var));
        }
    }

    plan.record
        .push((ACTIVE_VAR.to_string(), Some(name.to_string())));
    plan.record
        .push((VARS_VAR.to_string(), Some(now_managed.join(";"))));
    for var in &now_managed {
        plan.record.push((old_var(var), base(var)));
    }
    for var in &previously {
        if !contains(&now_managed, var) && current(&old_var(var)).is_some() {
            plan.record.push((old_var(var), None));
        }
    }
    plan
}

/// What `profile off` does: every managed variable goes back to its
/// recorded value, and the record is removed. `None` when no profile is in
/// effect.
pub fn plan_off(current: Lookup) -> Option<Plan> {
    current(ACTIVE_VAR)?;
    let previously = managed(current);
    let mut plan = Plan::default();
    for var in &previously {
        push_change(&mut plan, var, current(var), current(&old_var(var)));
    }
    plan.record.push((ACTIVE_VAR.to_string(), None));
    plan.record.push((VARS_VAR.to_string(), None));
    for var in &previously {
        if current(&old_var(var)).is_some() {
            plan.record.push((old_var(var), None));
        }
    }
    Some(plan)
}

fn push_change(plan: &mut Plan, name: &str, old: Option<String>, new: Option<String>) {
    if old != new {
        plan.changes.push(Change {
            name: name.to_string(),
            old,
            new,
        });
    }
}

/// The text of a new profile. With `from`, each `(name, value)` is set to
/// its current value; otherwise the file is a commented template.
pub fn template(name: &str, from: &[(String, String)]) -> String {
    let mut out = format!(
        "# Envarly profile. Apply it to one terminal, and undo it, with:\n\
         #   envarly profile use {name} --shell pwsh | Out-String | Invoke-Expression\n\
         #   envarly profile off --shell pwsh | Out-String | Invoke-Expression\n\
         # (Git Bash: eval \"$(envarly profile use {name} --shell bash)\")\n\
         # Nothing is written to the registry. This file is plain text: keep\n\
         # tokens and passwords out of it.\n\
         \n\
         description = \"\"\n\
         \n\
         # Variables to remove from the terminal:\n\
         # unset = [\"HTTP_PROXY\", \"HTTPS_PROXY\"]\n\
         \n\
         [set]\n"
    );
    if from.is_empty() {
        out.push_str("# JAVA_HOME = 'C:\\Program Files\\Java\\jdk-21'\n");
    }
    for (var, value) in from {
        out.push_str(&format!("{} = {}\n", toml_key(var), toml_string(value)));
    }
    out.push_str(
        "\n\
         [path]\n\
         # Entries may use %NAME%, including variables set above.\n\
         # prepend = ['%JAVA_HOME%\\bin']\n\
         # append = []\n\
         # remove = ['C:\\Program Files\\Java\\jdk-17\\bin']\n",
    );
    out
}

fn toml_key(name: &str) -> String {
    if name
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-'))
    {
        name.to_string()
    } else {
        toml_basic(name)
    }
}

/// A literal string (`'…'`, no escapes, so Windows paths read as written)
/// when the value allows one, else a basic string.
fn toml_string(value: &str) -> String {
    if value.contains(['\'', '\n', '\r']) || value.chars().any(char::is_control) {
        toml_basic(value)
    } else {
        format!("'{value}'")
    }
}

fn toml_basic(s: &str) -> String {
    let mut out = String::from("\"");
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if c.is_control() => out.push_str(&format!("\\u{:04X}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

/// Where profiles live: `%ENVARLY_PROFILES_DIR%` if set (for a dotfiles
/// checkout), else `%APPDATA%\Envarly\profiles`.
pub fn profiles_dir() -> PathBuf {
    match std::env::var_os("ENVARLY_PROFILES_DIR") {
        Some(dir) if !dir.is_empty() => PathBuf::from(dir),
        _ => dirs_next::config_dir()
            .unwrap_or_else(|| PathBuf::from("."))
            .join("Envarly")
            .join("profiles"),
    }
}

pub fn profile_path(dir: &Path, name: &str) -> PathBuf {
    dir.join(format!("{name}.toml"))
}

/// The profile names in `dir`, sorted ignoring case. A missing directory
/// has none.
pub fn list(dir: &Path) -> Result<Vec<String>, EnvarlyError> {
    let entries = match std::fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(e) => return Err(e.into()),
    };
    let mut names: Vec<String> = entries
        .filter_map(Result::ok)
        .filter_map(|e| {
            let path = e.path();
            let is_toml = path
                .extension()
                .is_some_and(|x| x.eq_ignore_ascii_case("toml"));
            let stem = path.file_stem()?.to_str()?.to_string();
            (is_toml && check_name(&stem).is_ok()).then_some(stem)
        })
        .collect();
    names.sort_by_key(|n| n.to_lowercase());
    Ok(names)
}

pub fn load(dir: &Path, name: &str) -> Result<Profile, EnvarlyError> {
    check_name(name)?;
    let path = profile_path(dir, name);
    let text = std::fs::read_to_string(&path).map_err(|e| {
        if e.kind() == std::io::ErrorKind::NotFound {
            EnvarlyError::InvalidInput(format!(
                "no profile named {name:?} in {}; see `envarly profile list`",
                dir.display()
            ))
        } else {
            e.into()
        }
    })?;
    parse(&text).map_err(|e| match e {
        EnvarlyError::InvalidInput(message) => {
            EnvarlyError::InvalidInput(format!("{}: {message}", path.display()))
        }
        other => other,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn env(pairs: &[(&str, &str)]) -> HashMap<String, String> {
        pairs
            .iter()
            .map(|(k, v)| (k.to_ascii_uppercase(), v.to_string()))
            .collect()
    }

    fn lookup(map: &HashMap<String, String>) -> impl Fn(&str) -> Option<String> + '_ {
        move |name: &str| map.get(&name.to_ascii_uppercase()).cloned()
    }

    /// Runs `plan`'s statements against `map`, as the shell would.
    fn run(map: &mut HashMap<String, String>, plan: &Plan) {
        for (name, value) in plan.statements() {
            match value {
                Some(v) => map.insert(name.to_ascii_uppercase(), v),
                None => map.remove(&name.to_ascii_uppercase()),
            };
        }
    }

    fn no_skip(_: &str, _: &str) -> Option<&'static str> {
        None
    }

    fn java(version: &str, other: &str) -> Profile {
        parse(&format!(
            "[set]\n\
             JAVA_HOME = 'C:\\jdk-{version}'\n\
             [path]\n\
             prepend = ['%JAVA_HOME%\\bin']\n\
             remove = ['C:\\jdk-{other}\\bin']\n"
        ))
        .unwrap()
    }

    #[test]
    fn use_then_off_restores_the_terminal() {
        let start = env(&[
            ("JAVA_HOME", r"C:\jdk-17"),
            ("PATH", r"C:\jdk-17\bin;C:\Windows"),
            ("HTTP_PROXY", "http://proxy:8080"),
        ]);
        let mut profile = java("21", "17");
        profile.unset.push("HTTP_PROXY".into());
        let mut terminal = start.clone();

        let plan = plan_use("java21", &profile, &lookup(&terminal), &no_skip);
        run(&mut terminal, &plan);
        assert_eq!(terminal["JAVA_HOME"], r"C:\jdk-21");
        assert_eq!(terminal["PATH"], r"C:\jdk-21\bin;C:\Windows");
        assert!(!terminal.contains_key("HTTP_PROXY"));
        assert_eq!(terminal[ACTIVE_VAR], "java21");

        let off = plan_off(&lookup(&terminal)).unwrap();
        run(&mut terminal, &off);
        assert_eq!(terminal, start);
    }

    #[test]
    fn switching_profiles_does_not_stack_path_entries() {
        let start = env(&[("PATH", r"C:\Windows")]);
        let mut terminal = start.clone();
        for _ in 0..3 {
            for (v, other) in [("17", "21"), ("21", "17")] {
                let plan = plan_use(v, &java(v, other), &lookup(&terminal), &no_skip);
                run(&mut terminal, &plan);
            }
        }
        assert_eq!(terminal["PATH"], r"C:\jdk-21\bin;C:\Windows");
        let off = plan_off(&lookup(&terminal)).unwrap();
        run(&mut terminal, &off);
        assert_eq!(terminal, start);
    }

    #[test]
    fn switching_restores_what_only_the_old_profile_changed() {
        let start = env(&[("HTTP_PROXY", "http://proxy:8080"), ("PATH", "C:\\x")]);
        let mut terminal = start.clone();
        let no_proxy = parse("unset = ['HTTP_PROXY']").unwrap();
        let plan = plan_use("direct", &no_proxy, &lookup(&terminal), &no_skip);
        run(&mut terminal, &plan);
        assert!(!terminal.contains_key("HTTP_PROXY"));

        let plan = plan_use("java", &java("21", "17"), &lookup(&terminal), &no_skip);
        assert!(plan
            .changes
            .iter()
            .any(|c| c.name == "HTTP_PROXY" && c.new.as_deref() == Some("http://proxy:8080")));
        run(&mut terminal, &plan);
        assert_eq!(terminal["HTTP_PROXY"], "http://proxy:8080");
        assert_eq!(terminal[VARS_VAR], "JAVA_HOME;PATH");
        assert!(!terminal.contains_key(&old_var("HTTP_PROXY")));
    }

    #[test]
    fn prepend_moves_an_entry_to_the_front_and_append_keeps_its_place() {
        let ops = PathOps {
            prepend: vec![r"C:\b\".into(), r"c:\a".into()],
            append: vec![r"C:\d".into(), r"C:\B".into()],
            remove: vec![r"C:\gone".into()],
        };
        let none = |_: &str| None;
        assert_eq!(
            apply_path(Some(r"C:\a;C:\gone;;C:\b;C:\d"), &ops, &none),
            r"C:\b\;c:\a;C:\d"
        );
        assert_eq!(apply_path(None, &ops, &none), r"C:\b\;c:\a;C:\d");
    }

    #[test]
    fn values_expand_against_the_terminal_before_the_profile() {
        let terminal = env(&[("BASE", r"C:\tools"), ("JAVA_HOME", r"C:\old")]);
        let profile = parse(
            "[set]\nJAVA_HOME = '%BASE%\\jdk'\nKEEP = '%UNKNOWN%'\n\
             [path]\nappend = ['%JAVA_HOME%\\bin']\n",
        )
        .unwrap();
        let plan = plan_use("p", &profile, &lookup(&terminal), &no_skip);
        let new = |n: &str| {
            plan.changes
                .iter()
                .find(|c| c.name == n)
                .and_then(|c| c.new.clone())
        };
        assert_eq!(new("JAVA_HOME").as_deref(), Some(r"C:\tools\jdk"));
        assert_eq!(new("KEEP").as_deref(), Some("%UNKNOWN%"));
        assert_eq!(new("PATH").as_deref(), Some(r"C:\tools\jdk\bin"));
    }

    #[test]
    fn a_variable_the_shell_cannot_take_is_skipped_and_not_recorded() {
        let profile = parse("[set]\n\"ProgramFiles(x86)\" = 'x'\nOK = 'y'\n").unwrap();
        let bash =
            |n: &str, v: &str| crate::shell_sync::skip_reason(crate::shell_sync::Shell::Bash, n, v);
        let plan = plan_use("p", &profile, &|_: &str| None, &bash);
        assert_eq!(plan.skipped.len(), 1);
        assert_eq!(plan.skipped[0].0, "ProgramFiles(x86)");
        assert!(plan
            .record
            .contains(&(VARS_VAR.to_string(), Some("OK".to_string()))));
    }

    #[test]
    fn off_without_a_profile_does_nothing() {
        assert_eq!(plan_off(&|_: &str| None), None);
    }

    #[test]
    fn unchanged_values_are_not_listed_as_changes() {
        let terminal = env(&[("JAVA_HOME", r"C:\jdk-21")]);
        let profile = parse("[set]\nJAVA_HOME = 'C:\\jdk-21'\n").unwrap();
        let plan = plan_use("p", &profile, &lookup(&terminal), &no_skip);
        assert!(plan.changes.is_empty());
        assert!(plan
            .record
            .contains(&(VARS_VAR.to_string(), Some("JAVA_HOME".to_string()))));
    }

    #[test]
    fn parse_refuses_mistakes() {
        for (text, wanted) in [
            ("[paths]\nprepend = []", "unknown field"),
            ("[set]\nPath = 'x'", "[path]"),
            ("unset = ['ENVARLY_PROFILE_VARS']", "Envarly's own"),
            ("unset = ['A']\n[set]\na = 'x'", "both set and unset"),
            ("[path]\nprepend = ['C:\\a;C:\\b']", "contains ';'"),
            ("[set]\n'A=B' = 'x'", "not a valid name"),
        ] {
            let err = parse(text).unwrap_err().to_string();
            assert!(err.contains(wanted), "{text:?}: {err}");
        }
    }

    #[test]
    fn names_become_safe_file_names() {
        for good in ["java21", "proxy.off", "a_b-c"] {
            assert!(check_name(good).is_ok(), "{good}");
        }
        for bad in ["", ".hidden", "-x", "a/b", r"..\x", "a b", "日本"] {
            assert!(check_name(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn template_round_trips_through_the_parser() {
        let from = vec![
            ("JAVA_HOME".to_string(), r"C:\Program Files\jdk".to_string()),
            ("QUOTE".to_string(), "it's \"x\"\\".to_string()),
            ("ProgramFiles(x86)".to_string(), r"C:\P".to_string()),
        ];
        let profile = parse(&template("p", &from)).unwrap();
        assert_eq!(profile.set["JAVA_HOME"], r"C:\Program Files\jdk");
        assert_eq!(profile.set["QUOTE"], "it's \"x\"\\");
        assert_eq!(profile.set["ProgramFiles(x86)"], r"C:\P");
        assert_eq!(
            parse(&template("p", &[])).unwrap(),
            Profile {
                description: Some(String::new()),
                ..Profile::default()
            }
        );
    }

    #[test]
    fn list_finds_valid_toml_files_only() {
        let dir = tempfile::tempdir().unwrap();
        for f in ["b.toml", "A.toml", "notes.txt", ".x.toml"] {
            std::fs::write(dir.path().join(f), "").unwrap();
        }
        assert_eq!(list(dir.path()).unwrap(), vec!["A", "b"]);
        assert!(list(&dir.path().join("missing")).unwrap().is_empty());
        let err = load(dir.path(), "nope").unwrap_err().to_string();
        assert!(err.contains("no profile named \"nope\""), "{err}");
    }
}
