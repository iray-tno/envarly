//! CLI subcommands. No subcommand → the caller launches the GUI instead.
//!
//! `get`/`list`/`export`/`doctor`/`check`/`path list`/`snapshot list`/`snapshot diff`/`shell-sync`
//! and `profile list`/`show`/`use`/`off` are read-only (`use`/`off` only print statements for the
//! shell to evaluate); `snapshot create` writes only a snapshot file, `profile new` only a profile file.
//! `import`/`set`/`delete`, `path add`/`remove`/`dedup`/`clean` and `snapshot restore` can write to
//! the registry, but are dry-run by default and only do so when `--apply` is
//! passed. `snapshot delete` likewise deletes a snapshot file only with `--apply`.

use crate::model::{EnvChange, EnvSnapshot, VarScope};
use clap::{Parser, Subcommand, ValueEnum};

// `println!`/`print!` for this module that stop quietly when stdout is closed,
// as in `envarly list | head`. The std macros panic there ("failed printing
// to stdout"). The reader has gone, so there is no one left to report to.
macro_rules! println {
    ($($arg:tt)*) => {{
        use std::io::Write as _;
        if writeln!(std::io::stdout(), $($arg)*).is_err() {
            std::process::exit(0);
        }
    }};
}
macro_rules! print {
    ($($arg:tt)*) => {{
        use std::io::Write as _;
        if write!(std::io::stdout(), $($arg)*).is_err() {
            std::process::exit(0);
        }
    }};
}

#[derive(Parser)]
#[command(
    name = "envarly",
    about = "Windows environment variable manager",
    version
)]
struct Cli {
    #[command(subcommand)]
    command: Command,
    /// Print secret values (tokens, passwords, keys) instead of ********
    /// in `list` and in change previews. `get`, `export`, JSON output and
    /// `shell-sync` always print real values.
    #[arg(long, global = true)]
    show_secrets: bool,
}

/// Set once from `--show-secrets` before any command runs.
static SHOW_SECRETS: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// `value` as text output shows it: masked if `name`/`value` is a secret,
/// unless `--show-secrets` was given.
fn shown<'a>(name: &str, value: &'a str) -> &'a str {
    crate::secrets::shown(
        name,
        value,
        SHOW_SECRETS.load(std::sync::atomic::Ordering::Relaxed),
    )
}

#[derive(Subcommand)]
enum Command {
    /// Print the value of an environment variable (read-only)
    Get {
        /// Variable name (case-insensitive)
        name: String,
        #[arg(long, value_enum, default_value_t = ScopeArg::All)]
        scope: ScopeArg,
    },
    /// List environment variables (read-only)
    List {
        #[arg(long, value_enum, default_value_t = ScopeArg::All)]
        scope: ScopeArg,
        #[arg(long, value_enum, default_value_t = ListFormat::Text)]
        format: ListFormat,
    },
    /// Export environment variables to a file or stdout (read-only)
    Export {
        #[arg(long, value_enum, default_value_t = ScopeArg::All)]
        scope: ScopeArg,
        #[arg(long, value_enum, default_value_t = ExportFormat::Json)]
        format: ExportFormat,
        /// Write to this file instead of stdout
        #[arg(short, long)]
        output: Option<std::path::PathBuf>,
    },
    /// Import environment variables from a previously exported file. Dry-run
    /// by default — nothing is written to the registry unless --apply is
    /// passed.
    Import {
        /// Path to a previously exported .json, .reg or .env file
        file: std::path::PathBuf,
        #[arg(long, value_enum, default_value_t = ImportFormat::Json)]
        format: ImportFormat,
        #[arg(long, value_enum, default_value_t = ScopeArg::All)]
        scope: ScopeArg,
        #[arg(long, value_enum, default_value_t = StrategyArg::Merge)]
        strategy: StrategyArg,
        /// Actually write the changes to the registry. Without this flag,
        /// only prints what would change.
        #[arg(long)]
        apply: bool,
    },
    /// Set a single environment variable. Dry-run by default — nothing is
    /// written unless --apply is passed.
    Set {
        /// Variable name (case-insensitive)
        name: String,
        /// New value
        value: String,
        #[arg(long, value_enum, default_value_t = WriteScopeArg::User)]
        scope: WriteScopeArg,
        #[arg(long, value_enum, default_value_t = KindArg::Auto)]
        kind: KindArg,
        /// Actually write the change to the registry. Without this flag,
        /// only prints what would change.
        #[arg(long)]
        apply: bool,
    },
    /// Delete a single environment variable. Dry-run by default — nothing is
    /// written unless --apply is passed.
    Delete {
        /// Variable name (case-insensitive)
        name: String,
        #[arg(long, value_enum, default_value_t = WriteScopeArg::User)]
        scope: WriteScopeArg,
        /// Actually write the change to the registry. Without this flag,
        /// only prints what would change.
        #[arg(long)]
        apply: bool,
    },
    /// Report problems in User and System variables, the same ones the GUI
    /// shows (read-only). Exits with 2 when any needs attention, so scripts
    /// and CI can fail on it.
    Doctor {
        #[arg(long, value_enum, default_value_t = ListFormat::Text)]
        format: ListFormat,
    },
    /// Show which file runs when you type a command, and what it shadows, on
    /// the PATH a newly started program gets (read-only). Exits with 1 when
    /// the command is not found, or when a full path is not the file that
    /// runs.
    Check {
        /// A command name (`node`, `node.exe`) or a full path to an executable
        command: String,
        #[arg(long, value_enum, default_value_t = ListFormat::Text)]
        format: ListFormat,
    },
    /// List, add or remove individual PATH entries. Changes are dry-run by
    /// default — nothing is written unless --apply is passed.
    Path {
        #[command(subcommand)]
        action: PathCommand,
    },
    /// Save, list and compare snapshots of User and System variables — the
    /// same encrypted snapshots the GUI shows.
    Snapshot {
        #[command(subcommand)]
        action: SnapshotCommand,
    },
    /// Print statements that bring this terminal's environment up to date
    /// with the registry, for variables changed since it started
    /// (read-only). Evaluate the output in the shell:
    ///   PowerShell: envarly shell-sync --shell pwsh | Out-String | Invoke-Expression
    ///   Git Bash:   eval "$(envarly shell-sync --shell bash)"
    ///   cmd:        envarly shell-sync --shell cmd > "%TEMP%\envarly-sync.cmd" && call "%TEMP%\envarly-sync.cmd"
    /// Variables deleted from the registry are not removed.
    ShellSync {
        #[arg(long, value_enum)]
        shell: ShellArg,
        /// Set every variable, not only those that differ from this terminal
        #[arg(long)]
        all: bool,
    },
    /// Inspect a running process's environment and compare it with the
    /// registry: why does this terminal or editor still see an old value?
    /// Read-only; the process is never modified.
    Process {
        #[command(subcommand)]
        action: ProcessCommand,
    },
    /// Switch a set of variables in one terminal: JDK versions, proxy on
    /// and off. Profiles are TOML files in %APPDATA%\Envarly\profiles (or
    /// %ENVARLY_PROFILES_DIR%). Nothing is written to the registry.
    ///   PowerShell: envarly profile use NAME --shell pwsh | Out-String | Invoke-Expression
    ///   Git Bash:   eval "$(envarly profile use NAME --shell bash)"
    ///   cmd:        envarly profile use NAME --shell cmd > "%TEMP%\envarly-profile.cmd" && call "%TEMP%\envarly-profile.cmd"
    /// `profile off` the same way undoes it.
    Profile {
        #[command(subcommand)]
        action: ProfileCommand,
    },
    /// Internal: remove Envarly install directory from PATH. Called by the uninstaller.
    #[command(name = "path-cleanup", hide = true)]
    PathCleanup {
        /// Print what would change without modifying the registry.
        #[arg(long)]
        dry_run: bool,
    },
}

#[derive(Subcommand)]
enum PathCommand {
    /// Print PATH one entry per line (read-only)
    List {
        /// `effective` is what a newly started program gets: System PATH,
        /// then User PATH
        #[arg(long, value_enum, default_value_t = PathListScope::Effective)]
        scope: PathListScope,
        #[arg(long, value_enum, default_value_t = ListFormat::Text)]
        format: ListFormat,
    },
    /// Add a directory to PATH, unless an equivalent entry is already there
    /// (compared like `doctor`'s duplicate check: expanded, any case, with or
    /// without a trailing backslash). Dry-run unless --apply is passed.
    Add {
        dir: String,
        #[arg(long, value_enum, default_value_t = WriteScopeArg::User)]
        scope: WriteScopeArg,
        /// Put it first instead of last
        #[arg(long)]
        prepend: bool,
        /// Actually write the change to the registry. Without this flag,
        /// only prints what would change.
        #[arg(long)]
        apply: bool,
    },
    /// Remove every entry equivalent to a directory from PATH. Dry-run
    /// unless --apply is passed.
    Remove {
        dir: String,
        #[arg(long, value_enum, default_value_t = WriteScopeArg::User)]
        scope: WriteScopeArg,
        /// Actually write the change to the registry. Without this flag,
        /// only prints what would change.
        #[arg(long)]
        apply: bool,
    },
    /// Remove duplicate entries, keeping the first of each (the one Windows
    /// searches). Same as `clean --duplicates`. Dry-run unless --apply is
    /// passed.
    Dedup {
        #[arg(long, value_enum, default_value_t = WriteScopeArg::User)]
        scope: WriteScopeArg,
        /// Actually write the change to the registry. Without this flag,
        /// only prints what would change.
        #[arg(long)]
        apply: bool,
    },
    /// Remove entries that do not exist and/or duplicates (both when neither
    /// flag is given) — what `doctor` reports for that PATH. Dry-run unless
    /// --apply is passed.
    Clean {
        #[arg(long, value_enum, default_value_t = WriteScopeArg::User)]
        scope: WriteScopeArg,
        /// Remove entries whose directory does not exist
        #[arg(long)]
        missing: bool,
        /// Remove duplicate entries, keeping the first of each
        #[arg(long)]
        duplicates: bool,
        /// Actually write the change to the registry. Without this flag,
        /// only prints what would change.
        #[arg(long)]
        apply: bool,
    },
}

#[derive(Subcommand)]
enum SnapshotCommand {
    /// List saved snapshots, newest first (read-only)
    List {
        #[arg(long, value_enum, default_value_t = ListFormat::Text)]
        format: ListFormat,
    },
    /// Save the current User and System variables as a new snapshot. Writes
    /// a snapshot file only; the registry is not touched.
    Create {
        /// Name for the snapshot (default: the current date and time)
        label: Option<String>,
    },
    /// Show what changed between a snapshot and the current registry, or
    /// between two snapshots (read-only). IDs come from `snapshot list`;
    /// `latest` is the newest snapshot.
    Diff {
        /// Snapshot to compare from
        id: String,
        /// Snapshot to compare to (default: the current registry)
        other: Option<String>,
        #[arg(long, value_enum, default_value_t = ScopeArg::All)]
        scope: ScopeArg,
    },
    /// Put User and System variables back as a snapshot has them, like the
    /// GUI's restore: variables the snapshot lacks are deleted. Dry-run by
    /// default — nothing is written unless --apply is passed. `latest`
    /// undoes the last apply.
    Restore {
        /// Snapshot ID from `snapshot list`, or `latest`
        id: String,
        #[arg(long, value_enum, default_value_t = ScopeArg::All)]
        scope: ScopeArg,
        /// Actually write the changes to the registry. Without this flag,
        /// only prints what would change.
        #[arg(long)]
        apply: bool,
    },
    /// Delete a saved snapshot. Dry-run by default — the file is deleted
    /// only when --apply is passed.
    Delete {
        /// Snapshot ID from `snapshot list`, or `latest`
        id: String,
        /// Actually delete the snapshot. Without this flag, only prints
        /// which one would be deleted.
        #[arg(long)]
        apply: bool,
    },
}

#[derive(Clone, ValueEnum, Default)]
enum PathListScope {
    #[default]
    Effective,
    User,
    System,
}

#[derive(Clone, ValueEnum, Default)]
enum ScopeArg {
    #[default]
    All,
    User,
    System,
}

#[derive(Clone, ValueEnum, Default)]
enum ListFormat {
    #[default]
    Text,
    Json,
}

#[derive(Clone, ValueEnum, Default)]
enum ExportFormat {
    #[default]
    Json,
    Reg,
    Ps1,
    DscV2,
    DscV3,
    Ansible,
    /// .env (KEY=VALUE); also accepted as `env`
    #[value(alias = "env")]
    Dotenv,
}

#[derive(Clone, ValueEnum, Default)]
enum ImportFormat {
    #[default]
    Json,
    Reg,
    /// .env (KEY=VALUE); also accepted as `env`. Has no scopes: imported
    /// into User, or System with --scope system.
    #[value(alias = "env")]
    Dotenv,
}

#[derive(Clone, ValueEnum, Default)]
enum StrategyArg {
    #[default]
    Merge,
    Replace,
}

#[derive(Subcommand)]
enum ProfileCommand {
    /// List profiles; `*` marks the one in effect in this terminal
    List,
    /// Show what `profile use` would change in this terminal
    Show { name: String },
    /// Create a profile file to edit, optionally from this terminal's values
    New {
        name: String,
        /// Variables to copy from this terminal, comma-separated
        /// (`--from JAVA_HOME,MAVEN_HOME`). PATH is edited in [path] instead.
        #[arg(long, value_delimiter = ',')]
        from: Vec<String>,
        /// Overwrite an existing profile of that name
        #[arg(long)]
        force: bool,
    },
    /// Print statements that apply a profile to this terminal, undoing the
    /// one in effect first. Evaluate the output in the shell.
    Use {
        name: String,
        #[arg(long, value_enum)]
        shell: ShellArg,
    },
    /// Print statements that undo the profile in effect in this terminal.
    /// Evaluate the output in the shell.
    Off {
        #[arg(long, value_enum)]
        shell: ShellArg,
    },
}

#[derive(Subcommand)]
enum ProcessCommand {
    /// List running processes: PID, parent PID and name
    List {
        /// Only processes whose name contains this text, or with this PID
        filter: Option<String>,
        #[arg(long, value_enum, default_value_t = ListFormat::Text)]
        format: ListFormat,
    },
    /// Compare a process's environment with what the registry gives a new
    /// process: stale and missing variables, and those the process set
    /// itself. Exits with 1 when the process cannot be read.
    Diff {
        /// A PID, or a process name that matches exactly one process
        process: String,
        #[arg(long, value_enum, default_value_t = ListFormat::Text)]
        format: ListFormat,
    },
}

#[derive(Clone, Copy, ValueEnum)]
enum ShellArg {
    /// PowerShell 7 or Windows PowerShell
    Pwsh,
    /// Git Bash (MSYS2) or Cygwin
    Bash,
    /// cmd.exe
    Cmd,
}

/// Scope for a single-variable write. No `All` — a write always targets one scope.
#[derive(Clone, ValueEnum, Default)]
enum WriteScopeArg {
    #[default]
    User,
    System,
}

#[derive(Clone, Copy, ValueEnum, Default)]
enum KindArg {
    #[default]
    Auto,
    String,
    ExpandString,
}

/// Parse CLI args and execute the subcommand. Never returns — exits the process.
/// Only called when args.len() > 1.
pub fn run() -> ! {
    let cli = Cli::parse(); // prints help / version and exits on parse error
    SHOW_SECRETS.store(cli.show_secrets, std::sync::atomic::Ordering::Relaxed);

    if let Err(e) = execute(cli.command) {
        eprintln!("Error: {e}");
        std::process::exit(1);
    }
    std::process::exit(0);
}

fn execute(command: Command) -> Result<(), crate::error::EnvarlyError> {
    use crate::env_store;
    use crate::export;

    match command {
        Command::Get { name, scope } => {
            let vars = env_store::read_all()?;
            let found: Vec<_> = vars
                .iter()
                .filter(|v| {
                    v.name.eq_ignore_ascii_case(&name)
                        && match scope {
                            ScopeArg::User => matches!(v.scope, VarScope::User),
                            ScopeArg::System => matches!(v.scope, VarScope::System),
                            ScopeArg::All => true,
                        }
                })
                .collect();

            if found.is_empty() {
                eprintln!("Variable '{}' not found", name);
                std::process::exit(1);
            }
            for v in found {
                println!("{}", v.value);
            }
        }

        Command::List { scope, format } => {
            let vars = env_store::read_all()?;
            let filtered: Vec<_> = vars
                .iter()
                .filter(|v| match scope {
                    ScopeArg::User => matches!(v.scope, VarScope::User),
                    ScopeArg::System => matches!(v.scope, VarScope::System),
                    ScopeArg::All => true,
                })
                .collect();

            match format {
                ListFormat::Json => {
                    println!("{}", serde_json::to_string_pretty(&filtered)?);
                }
                ListFormat::Text => {
                    for v in &filtered {
                        let tag = match v.scope {
                            VarScope::User => "user",
                            VarScope::System => "sys ",
                            VarScope::OtherUser => "other",
                        };
                        println!("[{}] {}={}", tag, v.name, shown(&v.name, &v.value));
                    }
                }
            }
        }

        Command::Doctor { format } => {
            use crate::diagnostics::{self, Severity};

            let vars = env_store::read_all()?;
            let unsupported = env_store::read_unsupported_values()?;
            let found = diagnostics::diagnose(
                diagnostics::DiagnosticView::Doctor,
                &vars,
                &unsupported,
                &crate::commands::diagnostics::SystemHost,
            );
            match format {
                ListFormat::Json => println!("{}", serde_json::to_string_pretty(&found)?),
                ListFormat::Text => print!("{}", diagnostics::format_text(&found)),
            }
            if found.iter().any(|d| d.severity == Severity::Attention) {
                std::process::exit(2);
            }
        }

        Command::Check { command, format } => {
            let result = crate::path_manage::check_command(&command)?;
            match format {
                ListFormat::Json => println!("{}", serde_json::to_string_pretty(&result)?),
                ListFormat::Text => print!("{}", crate::path_manage::format_check_text(&result)),
            }
            if !result.succeeded() {
                std::process::exit(1);
            }
        }

        Command::Path { action } => run_path(action)?,

        Command::Snapshot { action } => run_snapshot(action)?,

        Command::Process { action } => run_process(action)?,

        Command::Profile { action } => run_profile(action)?,

        Command::ShellSync { shell, all } => {
            use crate::shell_sync;

            let vars = env_store::read_all()?;
            let values = crate::diagnostics::effective_values(
                &vars,
                &crate::commands::diagnostics::SystemHost,
            );
            let current = |name: &str| std::env::var(name).ok();
            let updates = shell_sync::select(&values, &current, all);
            print!("{}", shell_sync::render(shell.into(), &updates));
        }

        Command::PathCleanup { dry_run } => {
            crate::path_manage::cleanup_path(dry_run);
        }

        Command::Export {
            scope,
            format,
            output,
        } => {
            let snapshot = env_store::read_snapshot()?;
            let export_scope = match scope {
                ScopeArg::User => export::ExportScope::User,
                ScopeArg::System => export::ExportScope::System,
                ScopeArg::All => export::ExportScope::All,
            };
            let content = match format {
                ExportFormat::Json => export::to_json(&snapshot, export_scope),
                ExportFormat::Reg => export::to_reg(&snapshot, export_scope),
                ExportFormat::Ps1 => export::to_ps1(&snapshot, export_scope),
                ExportFormat::DscV2 => export::to_dsc_v2(&snapshot, export_scope),
                ExportFormat::DscV3 => export::to_dsc_v3(&snapshot, export_scope),
                ExportFormat::Ansible => export::to_ansible(&snapshot, export_scope),
                ExportFormat::Dotenv => export::to_dotenv(&snapshot, export_scope),
            };
            match output {
                Some(path) => std::fs::write(&path, content.as_bytes())
                    .map_err(crate::error::EnvarlyError::Registry)?,
                None => print!("{}", content),
            }
        }

        Command::Import {
            file,
            format,
            scope,
            strategy,
            apply,
        } => {
            use crate::import::{diff_for_import, ImportStrategy};

            let content =
                std::fs::read_to_string(&file).map_err(crate::error::EnvarlyError::Registry)?;
            let imported = match format {
                ImportFormat::Json => export::parse_json(&content)?,
                ImportFormat::Reg => export::parse_reg(&content)?,
                ImportFormat::Dotenv => {
                    let vars = export::parse_dotenv(&content)?;
                    let (user, system) = match scope {
                        ScopeArg::System => (std::collections::HashMap::new(), vars),
                        _ => (vars, std::collections::HashMap::new()),
                    };
                    EnvSnapshot {
                        user,
                        system,
                        other_user: None,
                    }
                }
            };
            let current = env_store::read_snapshot()?;
            let scopes: Vec<VarScope> = match scope {
                ScopeArg::All => vec![VarScope::User, VarScope::System],
                ScopeArg::User => vec![VarScope::User],
                ScopeArg::System => vec![VarScope::System],
            };
            let import_strategy = match strategy {
                StrategyArg::Merge => ImportStrategy::Merge,
                StrategyArg::Replace => ImportStrategy::Replace,
            };
            let changes = diff_for_import(&current, &imported, &scopes, import_strategy);
            env_store::validate_changes(&changes)?;

            if changes.is_empty() {
                println!("Already up to date — nothing to change.");
                return Ok(());
            }

            let strategy_label = match strategy {
                StrategyArg::Merge => "merge",
                StrategyArg::Replace => "replace",
            };
            let scope_label = match scope {
                ScopeArg::All => "All",
                ScopeArg::User => "User",
                ScopeArg::System => "System",
            };
            println!(
                "{} {} change{} ({}, scope: {}):",
                if apply { "Applying" } else { "Would apply" },
                changes.len(),
                if changes.len() == 1 { "" } else { "s" },
                strategy_label,
                scope_label,
            );
            print_changes(&current, &changes);
            write_changes(&changes, apply)?;
        }

        Command::Set {
            name,
            value,
            scope,
            kind,
            apply,
        } => {
            env_store::validate_input(&name, Some(&value))?;
            let write_scope = match scope {
                WriteScopeArg::User => VarScope::User,
                WriteScopeArg::System => VarScope::System,
            };
            let current = env_store::read_snapshot()?;
            let stored = current_entry(&current, &write_scope, &name);
            // Show and write the name as the registry has it.
            let name = stored.map_or(name, |(stored, _)| stored.clone());
            let existing = stored.map(|(_, value)| value);
            let value_kind = crate::import::resolve_set_kind(explicit_kind(kind), &value, existing);

            let unchanged = existing
                .is_some_and(|e| e.value == value && crate::import::resolve_kind(e) == value_kind);
            if unchanged {
                println!("Already up to date — nothing to change.");
                return Ok(());
            }

            match existing {
                Some(e) if e.value != value => println!(
                    "  ~ {}={} (was {})  [{}]",
                    name,
                    shown(&name, &value),
                    shown(&name, &e.value),
                    scope_tag(&write_scope)
                ),
                Some(_) => println!(
                    "  ~ {}={}  [{}]",
                    name,
                    shown(&name, &value),
                    scope_tag(&write_scope)
                ),
                None => println!(
                    "  + {}={}  [{}]",
                    name,
                    shown(&name, &value),
                    scope_tag(&write_scope)
                ),
            }
            print_critical_warning(&write_scope, &name);

            let changes = vec![EnvChange::Set {
                name,
                value,
                value_kind,
                scope: write_scope,
            }];
            write_changes(&changes, apply)?;
        }

        Command::Delete { name, scope, apply } => {
            env_store::validate_input(&name, None)?;
            let write_scope = match scope {
                WriteScopeArg::User => VarScope::User,
                WriteScopeArg::System => VarScope::System,
            };
            let current = env_store::read_snapshot()?;
            let Some((name, _)) = current_entry(&current, &write_scope, &name) else {
                eprintln!(
                    "Variable '{}' not found in {} scope",
                    name,
                    scope_tag(&write_scope)
                );
                std::process::exit(1);
            };

            println!("  - {}  [{}]", name, scope_tag(&write_scope));
            print_critical_warning(&write_scope, name);

            let changes = vec![EnvChange::Delete {
                name: name.clone(),
                scope: write_scope,
            }];
            write_changes(&changes, apply)?;
        }
    }

    Ok(())
}

#[derive(serde::Serialize)]
struct PathListEntry<'a> {
    scope: VarScope,
    entry: &'a str,
}

fn run_path(action: PathCommand) -> Result<(), crate::error::EnvarlyError> {
    use crate::commands::diagnostics::SystemHost;
    use crate::{diagnostics, env_store, path_edit};

    let vars = env_store::read_all()?;
    let path_scope = match &action {
        PathCommand::Add { scope, .. }
        | PathCommand::Remove { scope, .. }
        | PathCommand::Dedup { scope, .. }
        | PathCommand::Clean { scope, .. }
            if matches!(scope, WriteScopeArg::System) =>
        {
            VarScope::System
        }
        _ => VarScope::User,
    };
    let target = |entry: &str| diagnostics::expand_for_scope(entry.trim(), &vars, &path_scope);
    let key = |entry: &str| diagnostics::path_key(&target(entry), &SystemHost);

    match action {
        PathCommand::List { scope, format } => {
            let scopes = match scope {
                PathListScope::Effective => vec![VarScope::System, VarScope::User],
                PathListScope::User => vec![VarScope::User],
                PathListScope::System => vec![VarScope::System],
            };
            let listed: Vec<PathListEntry> = scopes
                .iter()
                .flat_map(|scope| {
                    let value = vars
                        .iter()
                        .find(|v| &v.scope == scope && v.name.eq_ignore_ascii_case("PATH"))
                        .map_or("", |v| v.value.as_str());
                    path_edit::entries(value)
                        .into_iter()
                        .map(|entry| PathListEntry {
                            scope: scope.clone(),
                            entry,
                        })
                })
                .collect();
            match format {
                ListFormat::Json => println!("{}", serde_json::to_string_pretty(&listed)?),
                ListFormat::Text if scopes.len() == 1 => {
                    for item in &listed {
                        println!("{}", item.entry);
                    }
                }
                ListFormat::Text => {
                    for item in &listed {
                        let tag = format!("[{}]", scope_tag(&item.scope));
                        println!("{tag:<8} {}", item.entry);
                    }
                }
            }
            Ok(())
        }
        PathCommand::Add {
            dir,
            scope,
            prepend,
            apply,
        } => {
            let dir = path_edit::parse_dir(&dir)?;
            edit_path(scope, apply, |before, label| {
                let value = path_edit::add(before, &dir, prepend, &key);
                match value {
                    Some(_) => println!("  + {dir}  [{label}]"),
                    None => println!("{dir} is already in {label} — nothing to change."),
                }
                value
            })
        }
        PathCommand::Remove { dir, scope, apply } => {
            let dir = path_edit::parse_dir(&dir)?;
            edit_path(scope, apply, |before, label| {
                match path_edit::remove(before, &dir, &key) {
                    Some((value, removed)) => {
                        for entry in removed {
                            println!("  - {}  [{label}]", entry.trim());
                        }
                        Some(value)
                    }
                    None => {
                        eprintln!("{dir} is not in {label}");
                        std::process::exit(1);
                    }
                }
            })
        }
        PathCommand::Dedup { scope, apply } => clean_path(scope, apply, true, false, &key, &target),
        PathCommand::Clean {
            scope,
            missing,
            duplicates,
            apply,
        } => {
            // Neither flag means both.
            let both = !missing && !duplicates;
            clean_path(
                scope,
                apply,
                duplicates || both,
                missing || both,
                &key,
                &target,
            )
        }
    }
}

fn clean_path(
    scope: WriteScopeArg,
    apply: bool,
    duplicates: bool,
    missing: bool,
    key: &dyn Fn(&str) -> String,
    target: &dyn Fn(&str) -> String,
) -> Result<(), crate::error::EnvarlyError> {
    use crate::diagnostics::DiagnosticsHost;
    use crate::path_edit::{self, Removal};

    let host = crate::commands::diagnostics::SystemHost;
    let exists = |entry: &str| host.path_exists(&target(entry));
    edit_path(scope, apply, |before, label| {
        match path_edit::clean(before, duplicates, missing, key, &exists) {
            Some((value, removed)) => {
                for (entry, why) in removed {
                    let why = match why {
                        Removal::Duplicate => "duplicate",
                        Removal::Missing => "does not exist",
                    };
                    println!("  - {}  [{label}]  ({why})", entry.trim());
                }
                Some(value)
            }
            None => {
                println!("{label} has nothing to clean up.");
                None
            }
        }
    })
}

/// Reads PATH in `scope`, lets `edit` print what it changes and return the new
/// value (`None` for no change), then writes it like `set` does.
fn edit_path(
    scope: WriteScopeArg,
    apply: bool,
    edit: impl FnOnce(&str, &str) -> Option<String>,
) -> Result<(), crate::error::EnvarlyError> {
    use crate::path_edit;

    let write_scope = match scope {
        WriteScopeArg::User => VarScope::User,
        WriteScopeArg::System => VarScope::System,
    };
    let current = crate::env_store::read_snapshot()?;
    let map = match write_scope {
        VarScope::System => &current.system,
        _ => &current.user,
    };
    let stored = map
        .iter()
        .find(|(name, _)| name.eq_ignore_ascii_case("PATH"));
    let name = stored.map_or_else(|| "Path".to_string(), |(name, _)| name.clone());
    let existing = stored.map(|(_, value)| value);
    let before = existing.map_or("", |v| v.value.as_str());
    let label = format!("{} PATH", scope_tag(&write_scope));

    let Some(value) = edit(before, &label) else {
        return Ok(());
    };

    let changes = vec![EnvChange::Set {
        value_kind: path_edit::kind_for(&value, existing),
        name,
        value,
        scope: write_scope,
    }];
    write_changes(&changes, apply)
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct SnapshotSummary<'a> {
    id: &'a str,
    created_at: &'a str,
    label: &'a str,
    version: u32,
    user_count: usize,
    system_count: usize,
}

fn run_snapshot(action: SnapshotCommand) -> Result<(), crate::error::EnvarlyError> {
    use crate::{env_store, snapshot};

    match action {
        SnapshotCommand::List { format } => {
            let metas = snapshot::list_snapshots()?;
            match format {
                ListFormat::Json => {
                    // Metadata only: values can hold secrets.
                    let summaries: Vec<SnapshotSummary> = metas
                        .iter()
                        .map(|m| SnapshotSummary {
                            id: &m.id,
                            created_at: &m.created_at,
                            label: &m.label,
                            version: m.version,
                            user_count: m.snapshot.user.len(),
                            system_count: m.snapshot.system.len(),
                        })
                        .collect();
                    println!("{}", serde_json::to_string_pretty(&summaries)?);
                }
                ListFormat::Text if metas.is_empty() => println!("No snapshots yet."),
                ListFormat::Text => {
                    for m in &metas {
                        let legacy = if m.version < 2 {
                            "  (no registry types)"
                        } else {
                            ""
                        };
                        println!(
                            "{}  {}  {}{legacy}",
                            m.id,
                            local_time(&m.created_at),
                            m.label
                        );
                    }
                }
            }
        }
        SnapshotCommand::Create { label } => {
            let label = label
                .map(|l| l.trim().to_string())
                .filter(|l| !l.is_empty())
                .unwrap_or_else(|| chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string());
            let saved = snapshot::save_snapshot(env_store::read_snapshot()?, &label)?;
            println!("Saved snapshot {} \"{}\".", saved.id, saved.label);
        }
        SnapshotCommand::Diff { id, other, scope } => {
            let metas = snapshot::list_snapshots()?;
            let from = find_snapshot(&metas, &id)?;
            let (to, to_label) = match &other {
                Some(other) => {
                    let to = find_snapshot(&metas, other)?;
                    (to.snapshot.clone(), format!("\"{}\" ({})", to.label, to.id))
                }
                None => (
                    env_store::read_snapshot()?,
                    "the current registry".to_string(),
                ),
            };
            let changes =
                crate::import::diff_for_restore(&from.snapshot, &to, &write_scopes(&scope));
            if changes.is_empty() {
                println!(
                    "No differences between \"{}\" ({}) and {to_label}.",
                    from.label, from.id
                );
                return Ok(());
            }
            println!("From \"{}\" ({}) to {to_label}:", from.label, from.id);
            print_changes(&from.snapshot, &changes);
        }
        SnapshotCommand::Restore { id, scope, apply } => {
            let metas = snapshot::list_snapshots()?;
            let target = find_snapshot(&metas, &id)?;
            let current = env_store::read_snapshot()?;
            let changes =
                crate::import::diff_for_restore(&current, &target.snapshot, &write_scopes(&scope));
            if changes.is_empty() {
                println!(
                    "\"{}\" ({}) matches the current registry — nothing to change.",
                    target.label, target.id
                );
                return Ok(());
            }
            println!(
                "{} \"{}\" ({}): {} change{}",
                if apply { "Restoring" } else { "Would restore" },
                target.label,
                target.id,
                changes.len(),
                if changes.len() == 1 { "" } else { "s" },
            );
            print_changes(&current, &changes);
            if target.version < 2 {
                println!(
                    "\nThis snapshot has no registry types: existing variables keep their \
                     current type and new ones are detected automatically."
                );
            }
            for change in &changes {
                let (EnvChange::Set { name, scope, .. } | EnvChange::Delete { name, scope }) =
                    change;
                print_critical_warning(scope, name);
            }
            write_changes(&changes, apply)?;
        }
        SnapshotCommand::Delete { id, apply } => {
            let metas = snapshot::list_snapshots()?;
            let target = find_snapshot(&metas, &id)?;
            let what = format!(
                "\"{}\" ({}, {})",
                target.label,
                target.id,
                local_time(&target.created_at)
            );
            if apply {
                snapshot::delete_snapshot(&target.id)?;
                println!("Deleted snapshot {what}.");
            } else {
                println!("Would delete snapshot {what}.");
                println!("\nRun with --apply to delete it.");
            }
        }
    }
    Ok(())
}

impl From<ShellArg> for crate::shell_sync::Shell {
    fn from(shell: ShellArg) -> Self {
        match shell {
            ShellArg::Pwsh => Self::Pwsh,
            ShellArg::Bash => Self::Bash,
            ShellArg::Cmd => Self::Cmd,
        }
    }
}

fn run_profile(action: ProfileCommand) -> Result<(), crate::error::EnvarlyError> {
    use crate::error::EnvarlyError;
    use crate::profile;
    use crate::shell_sync::{self, Shell};

    let dir = profile::profiles_dir();
    let current = |name: &str| std::env::var(name).ok();
    let script = |shell: Shell, title: String, plan: &profile::Plan| {
        shell_sync::script(shell, &title, &plan.statements(), &plan.skipped, true)
    };
    let count = |n: usize| format!("{n} variable{}", if n == 1 { "" } else { "s" });

    match action {
        ProfileCommand::List => {
            let names = profile::list(&dir)?;
            if names.is_empty() {
                println!(
                    "No profiles in {}. Create one with `envarly profile new <name>`.",
                    dir.display()
                );
                return Ok(());
            }
            let active = current(profile::ACTIVE_VAR);
            let width = names.iter().map(String::len).max().unwrap_or(0);
            println!("Profiles in {}:", dir.display());
            for name in names {
                let mark = if active.as_deref() == Some(name.as_str()) {
                    '*'
                } else {
                    ' '
                };
                // The file's own problem, without the directory printed above.
                let parsed = std::fs::read_to_string(profile::profile_path(&dir, &name))
                    .map_err(EnvarlyError::from)
                    .and_then(|text| profile::parse(&text));
                let about = match parsed {
                    Ok(p) => p.description.unwrap_or_default(),
                    Err(EnvarlyError::InvalidInput(message)) => {
                        format!("(cannot be used: {message})")
                    }
                    Err(e) => format!("(cannot be used: {e})"),
                };
                println!("{mark} {name:<width$}  {about}");
            }
        }

        ProfileCommand::Show { name } => {
            let loaded = profile::load(&dir, &name)?;
            let plan = profile::plan_use(&name, &loaded, &current, &|_, _| None);
            if let Some(about) = loaded.description.filter(|d| !d.is_empty()) {
                println!("{name}: {about}");
            }
            if let Some(active) = current(profile::ACTIVE_VAR).filter(|a| *a != name) {
                println!("Undoes profile {active:?} first.");
            }
            if plan.changes.is_empty() {
                println!("Nothing changes in this terminal.");
            }
            for change in &plan.changes {
                print_profile_change(change);
            }
        }

        ProfileCommand::New { name, from, force } => {
            profile::check_name(&name)?;
            let mut values = Vec::new();
            for var in &from {
                profile::check_var_name(var)?;
                let value = current(var).ok_or_else(|| {
                    EnvarlyError::InvalidInput(format!("{var} is not set in this terminal"))
                })?;
                if crate::secrets::is_secret(var, &value) {
                    eprintln!(
                        "Warning: {var} looks like a secret. Profiles are plain text files; \
                         consider removing it from the profile."
                    );
                }
                values.push((var.clone(), value));
            }
            let path = profile::profile_path(&dir, &name);
            if path.exists() && !force {
                return Err(EnvarlyError::InvalidInput(format!(
                    "{} already exists; pass --force to overwrite it",
                    path.display()
                )));
            }
            std::fs::create_dir_all(&dir)?;
            std::fs::write(&path, profile::template(&name, &values))?;
            println!("Created {}", path.display());
        }

        ProfileCommand::Use { name, shell } => {
            let shell = Shell::from(shell);
            let loaded = profile::load(&dir, &name)?;
            let can_set = |n: &str, v: &str| shell_sync::skip_reason(shell, n, v);
            let plan = profile::plan_use(&name, &loaded, &current, &can_set);
            let title = format!("envarly profile use {name}: {}", count(plan.changes.len()));
            print!("{}", script(shell, title, &plan));
        }

        ProfileCommand::Off { shell } => {
            let shell = Shell::from(shell);
            match profile::plan_off(&current) {
                Some(plan) => {
                    let title = format!("envarly profile off: {}", count(plan.changes.len()));
                    print!("{}", script(shell, title, &plan));
                }
                None => print!(
                    "{}",
                    shell_sync::script(
                        shell,
                        "envarly profile off: no profile is in effect",
                        &[],
                        &[],
                        true
                    )
                ),
            }
        }
    }
    Ok(())
}

/// One line per variable `profile show` would change; PATH-like values list
/// the entries added and removed.
fn print_profile_change(change: &crate::profile::Change) {
    let name = &change.name;
    match (&change.old, &change.new) {
        (Some(old), Some(new)) => match crate::path_edit::entry_diff(old, new) {
            Some((added, removed)) => {
                println!("{name}:");
                if added.is_empty() && removed.is_empty() {
                    println!("  (same entries in a different order)");
                }
                for e in added {
                    println!("  + {e}");
                }
                for e in removed {
                    println!("  - {e}");
                }
            }
            None => println!("{name}: {} -> {}", shown(name, old), shown(name, new)),
        },
        (None, Some(new)) => println!("{name}: (not set) -> {}", shown(name, new)),
        (Some(old), None) => println!("{name}: {} -> (removed)", shown(name, old)),
        (None, None) => {}
    }
}

fn run_process(action: ProcessCommand) -> Result<(), crate::error::EnvarlyError> {
    use crate::error::EnvarlyError;
    use crate::process_env;

    let processes = process_env::list_processes()?;
    match action {
        ProcessCommand::List { filter, format } => {
            let shown: Vec<_> = match &filter {
                Some(query) => process_env::filter_processes(&processes, query),
                None => processes.iter().collect(),
            };
            match format {
                ListFormat::Json => println!("{}", serde_json::to_string_pretty(&shown)?),
                ListFormat::Text => {
                    for p in shown {
                        println!("{:>7}  {:>7}  {}", p.pid, p.parent_pid, p.name);
                    }
                }
            }
        }
        ProcessCommand::Diff { process, format } => {
            let matches = process_env::filter_processes(&processes, &process);
            let target = match matches.as_slice() {
                [one] => *one,
                [] => {
                    return Err(EnvarlyError::Process(format!(
                        "no running process matches {process:?}; see `envarly process list`"
                    )))
                }
                several => {
                    const SHOWN: usize = 10;
                    let mut pids: Vec<String> = several
                        .iter()
                        .take(SHOWN)
                        .map(|p| format!("{} ({})", p.pid, p.name))
                        .collect();
                    if several.len() > SHOWN {
                        pids.push(format!("and {} more", several.len() - SHOWN));
                    }
                    return Err(EnvarlyError::Process(format!(
                        "{process:?} matches {} processes, give a PID: {}",
                        several.len(),
                        pids.join(", ")
                    )));
                }
            };
            let process_vars = process_env::read_process_env(target.pid)?;
            let vars = crate::env_store::read_all()?;
            let registry = crate::diagnostics::effective_values(
                &vars,
                &crate::commands::diagnostics::SystemHost,
            );
            let diff = process_env::compare(&process_vars, &registry);
            match format {
                ListFormat::Json => println!("{}", serde_json::to_string_pretty(&diff)?),
                ListFormat::Text => print_process_diff(target, &diff),
            }
        }
    }
    Ok(())
}

fn print_process_diff(
    target: &crate::process_env::ProcessInfo,
    diff: &crate::process_env::ProcessEnvDiff,
) {
    println!(
        "{} (PID {}) compared with the registry:",
        target.name, target.pid
    );
    if diff.is_current() {
        println!("\nUp to date: every registry variable has its current value.");
    }
    if !diff.stale.is_empty() {
        println!("\nStale (changed in the registry after the process started):");
        for s in &diff.stale {
            let (process, registry) = (
                shown(&s.name, &s.process_value),
                shown(&s.name, &s.registry_value),
            );
            match s
                .entries
                .as_ref()
                .filter(|_| process == s.process_value && registry == s.registry_value)
            {
                Some(changes) => {
                    let (added, removed) = (&changes.registry_only, &changes.process_only);
                    println!("  ~ {}", s.name);
                    if added.is_empty() && removed.is_empty() {
                        println!("      (same entries in a different order)");
                    }
                    for entry in added {
                        println!("      + {entry}   (registry only)");
                    }
                    for entry in removed {
                        println!("      - {entry}   (process only)");
                    }
                }
                None => println!("  ~ {}={registry} (process has {process})", s.name),
            }
        }
    }
    if !diff.missing.is_empty() {
        println!("\nMissing (added to the registry after the process started):");
        for (name, value) in &diff.missing {
            println!("  + {name}={}", shown(name, value));
        }
    }
    if !diff.process_only.is_empty() {
        println!(
            "\nSet by the process or whatever launched it (or deleted from the registry since):"
        );
        for (name, value) in &diff.process_only {
            println!("    {name}={}", shown(name, value));
        }
    }
    if !diff.windows_provided.is_empty() {
        println!(
            "\n{} variables Windows provides to every process ({}, …) are not listed.",
            diff.windows_provided.len(),
            diff.windows_provided
                .iter()
                .take(3)
                .cloned()
                .collect::<Vec<_>>()
                .join(", ")
        );
    }
}

/// The User/System scopes a `--scope` selects.
fn write_scopes(scope: &ScopeArg) -> Vec<VarScope> {
    match scope {
        ScopeArg::All => vec![VarScope::User, VarScope::System],
        ScopeArg::User => vec![VarScope::User],
        ScopeArg::System => vec![VarScope::System],
    }
}

/// A snapshot by its ID, or the newest for `latest`.
fn find_snapshot<'a>(
    metas: &'a [crate::snapshot::SnapshotMeta],
    id: &str,
) -> Result<&'a crate::snapshot::SnapshotMeta, crate::error::EnvarlyError> {
    let found = if id.eq_ignore_ascii_case("latest") {
        metas.first()
    } else {
        metas.iter().find(|m| m.id == id)
    };
    found.ok_or_else(|| {
        crate::error::EnvarlyError::Snapshot(format!(
            "no snapshot {id:?}; run `envarly snapshot list` to see the IDs"
        ))
    })
}

/// An RFC 3339 time in the local time zone, to the minute.
fn local_time(rfc3339: &str) -> String {
    chrono::DateTime::parse_from_rfc3339(rfc3339)
        .map(|t| {
            t.with_timezone(&chrono::Local)
                .format("%Y-%m-%d %H:%M")
                .to_string()
        })
        .unwrap_or_else(|_| rfc3339.to_string())
}

/// One line per change, with the value it replaces from `before`. A change
/// between two `;` lists (PATH and the like) shows the entries added and
/// removed instead of both whole values.
fn print_changes(before: &EnvSnapshot, changes: &[EnvChange]) {
    for change in changes {
        match change {
            EnvChange::Set {
                name, value, scope, ..
            } => match current_value(before, scope, name) {
                Some(old) if old != value => match crate::path_edit::entry_diff(old, value)
                    // A secret is never shown entry by entry.
                    .filter(|_| shown(name, value) == value && shown(name, old) == old)
                {
                    Some((added, removed)) => {
                        let note = if added.is_empty() && removed.is_empty() {
                            "  (order or empty entries only)"
                        } else {
                            ""
                        };
                        println!("  ~ {name}  [{}]{note}", scope_tag(scope));
                        for entry in added {
                            println!("      + {entry}");
                        }
                        for entry in removed {
                            println!("      - {entry}");
                        }
                    }
                    None => println!(
                        "  ~ {name}={} (was {})  [{}]",
                        shown(name, value),
                        shown(name, old),
                        scope_tag(scope)
                    ),
                },
                Some(_) => println!("  ~ {name}={}  [{}]", shown(name, value), scope_tag(scope)),
                None => println!("  + {name}={}  [{}]", shown(name, value), scope_tag(scope)),
            },
            EnvChange::Delete { name, scope } => println!("  - {name}  [{}]", scope_tag(scope)),
        }
    }
}

fn write_changes(changes: &[EnvChange], apply: bool) -> Result<(), crate::error::EnvarlyError> {
    crate::env_store::validate_changes(changes)?;
    if !apply {
        println!("\nRun with --apply to write these changes to the registry.");
        return Ok(());
    }

    // Same safety net as the app: keep the environment as it was before writing.
    let before = crate::env_store::read_snapshot()?;
    crate::snapshot::save_auto_snapshot(before)?;

    println!();
    let result = crate::env_store::apply_changes(changes, |index, total, change, result| {
        let name = match change {
            EnvChange::Set { name, .. } | EnvChange::Delete { name, .. } => name,
        };
        match result {
            Ok(()) => println!("  [{}/{}] ok {}", index + 1, total, name),
            Err(e) => println!("  [{}/{}] FAILED {} ({})", index + 1, total, name, e),
        }
    });

    match result {
        Ok(()) => {
            println!(
                "\nApplied {} change{}.",
                changes.len(),
                if changes.len() == 1 { "" } else { "s" }
            );
            Ok(())
        }
        Err(e) => {
            eprintln!("\nApply failed: {}", e);
            std::process::exit(1);
        }
    }
}

fn current_value<'a>(current: &'a EnvSnapshot, scope: &VarScope, name: &str) -> Option<&'a str> {
    let map = match scope {
        VarScope::User => &current.user,
        VarScope::System => &current.system,
        VarScope::OtherUser => return None,
    };
    map.get(name).map(|v| v.value.as_str())
}

fn scope_tag(scope: &VarScope) -> &'static str {
    match scope {
        VarScope::User => "User",
        VarScope::System => "System",
        VarScope::OtherUser => "OtherUser",
    }
}

fn current_entry<'a>(
    current: &'a EnvSnapshot,
    scope: &VarScope,
    name: &str,
) -> Option<(&'a String, &'a crate::model::EnvValue)> {
    let map = match scope {
        VarScope::User => &current.user,
        VarScope::System => &current.system,
        VarScope::OtherUser => return None,
    };
    crate::import::find_entry(map, name)
}

fn explicit_kind(kind: KindArg) -> Option<crate::model::EnvValueKind> {
    match kind {
        KindArg::Auto => None,
        KindArg::String => Some(crate::model::EnvValueKind::String),
        KindArg::ExpandString => Some(crate::model::EnvValueKind::ExpandString),
    }
}

/// Mirrors `CRITICAL_VARS` in `src/components/StagedModal/StagedModal.tsx` —
/// informational only, doesn't block the write.
const CRITICAL_VARS: [&str; 3] = ["SYSTEMROOT", "WINDIR", "COMSPEC"];

fn print_critical_warning(scope: &VarScope, name: &str) {
    if matches!(scope, VarScope::System)
        && CRITICAL_VARS.contains(&name.to_ascii_uppercase().as_str())
    {
        println!(
            "  ⚠ {} is a critical system variable — changing it can break Windows or running applications.",
            name
        );
    }
}
