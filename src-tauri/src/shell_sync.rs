//! `envarly shell-sync`: shell statements that bring an already-open
//! terminal's environment up to date with the registry. Pure: the caller
//! passes the effective values (`diagnostics::effective_values`) and the
//! shell's current environment.
//!
//! The output is meant to be evaluated, so every value is quoted for its
//! shell such that no character in it can end the quoted string.
#![cfg_attr(not(windows), allow(dead_code))]

use crate::path_edit;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Shell {
    /// PowerShell 7 or Windows PowerShell: `… | Invoke-Expression`.
    Pwsh,
    /// Git Bash (MSYS2) or Cygwin: `eval "$(…)"`.
    Bash,
    /// cmd.exe: written to a batch file and `call`ed.
    Cmd,
}

/// The variables that differ from the shell's `current` environment (all of
/// them with `all`). Names compare case-insensitively, as Windows does.
pub fn select(
    values: &[(String, String)],
    current: &dyn Fn(&str) -> Option<String>,
    all: bool,
) -> Vec<(String, String)> {
    values
        .iter()
        .filter(|(name, value)| all || current(name).as_deref() != Some(value.as_str()))
        .cloned()
        .collect()
}

/// Why `shell` must not be handed `name=value`, if it must not.
pub fn skip_reason(shell: Shell, name: &str, value: &str) -> Option<&'static str> {
    match shell {
        Shell::Pwsh if name.eq_ignore_ascii_case("PSModulePath") => {
            Some("PowerShell builds it at startup")
        }
        Shell::Bash if !is_shell_name(name) => Some("not a valid shell variable name"),
        Shell::Cmd if value.contains(['\r', '\n']) => Some("cmd cannot set a line break"),
        _ => None,
    }
}

fn is_shell_name(name: &str) -> bool {
    let mut chars = name.chars();
    chars
        .next()
        .is_some_and(|c| c.is_ascii_alphabetic() || c == '_')
        && chars.all(|c| c.is_ascii_alphanumeric() || c == '_')
}

/// A PowerShell single-quoted string. PowerShell also ends one at the
/// typographic quotes ‘ ’ ‚ ‛, so those are doubled like `'`.
fn pwsh_quote(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 2);
    out.push('\'');
    for c in s.chars() {
        if matches!(c, '\'' | '\u{2018}' | '\u{2019}' | '\u{201A}' | '\u{201B}') {
            out.push(c);
        }
        out.push(c);
    }
    out.push('\'');
    out
}

/// A POSIX shell single-quoted string: nothing inside is special except `'`.
fn sh_quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', r"'\''"))
}

/// `set NAME=value` for a batch file, with each special character escaped on
/// its own. Quoting the whole assignment (`set "NAME=value"`) is not enough:
/// a `"` inside the value ends the quoted part, and a `&` after it runs a
/// command. `%` is doubled; `^`, `&`, `|`, `<`, `>` and `"` get a `^`.
/// Outside a block `(` and `)` are literal, and `!` is only special under
/// delayed expansion, which is off by default.
fn cmd_set(name: &str, value: &str) -> String {
    format!("@set {}={}", cmd_escape(name), cmd_escape(value))
}

fn cmd_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '%' => out.push_str("%%"),
            '^' | '&' | '|' | '<' | '>' | '"' => {
                out.push('^');
                out.push(c);
            }
            _ => out.push(c),
        }
    }
    out
}

fn statement(shell: Shell, name: &str, value: &str) -> String {
    match shell {
        Shell::Pwsh => format!(
            "[Environment]::SetEnvironmentVariable({}, {})",
            pwsh_quote(name),
            pwsh_quote(value)
        ),
        Shell::Bash if name.eq_ignore_ascii_case("PATH") => {
            // MSYS keeps PATH in POSIX form and puts its own directories
            // (/usr/bin, /mingw64/bin, …) first; keep those, convert the rest.
            let windows = path_edit::entries(value).join(";");
            format!(
                "__envarly_own=$(printf '%s\\n' \"$PATH\" | tr ':' '\\n' | grep -v -e '^/[A-Za-z]/' -e '^$' | paste -sd: -)\n\
                 export PATH=\"${{__envarly_own:+$__envarly_own:}}$(cygpath -u -p {})\"\n\
                 unset __envarly_own",
                sh_quote(&windows)
            )
        }
        Shell::Bash => format!("export {name}={}", sh_quote(value)),
        Shell::Cmd => cmd_set(name, value),
    }
}

/// The statement that removes `name` from the shell's environment.
fn unset_statement(shell: Shell, name: &str) -> String {
    match shell {
        // Not `SetEnvironmentVariable(name, $null)`: PowerShell passes $null
        // to a .NET string parameter as "", which leaves an empty variable.
        Shell::Pwsh => format!(
            "Remove-Item -LiteralPath {} -ErrorAction Ignore",
            pwsh_quote(&format!("Env:\\{name}"))
        ),
        Shell::Bash => format!("unset {name}"),
        Shell::Cmd => format!("@set {}=", cmd_escape(name)),
    }
}

/// A script that sets or removes (`None`) each variable in `changes`, after
/// a `title` comment, with `skipped` listed as comments at the end. The
/// caller has already checked each name and value with [`skip_reason`].
///
/// With `whole_path`, a PATH value is this terminal's complete PATH, read
/// from Envarly's own environment, rather than a registry value. Git Bash
/// then gets all of it converted back to POSIX form, its own directories
/// included, instead of keeping its own directories and adding the value.
pub fn script(
    shell: Shell,
    title: &str,
    changes: &[(String, Option<String>)],
    skipped: &[(String, &str)],
    whole_path: bool,
) -> String {
    let mut lines = vec![comment(shell, title)];
    for (name, value) in changes {
        lines.push(match value {
            None => unset_statement(shell, name),
            Some(value)
                if whole_path && shell == Shell::Bash && name.eq_ignore_ascii_case("PATH") =>
            {
                format!(
                    "export PATH=\"$(cygpath -u -p {})\"",
                    sh_quote(&path_edit::entries(value).join(";"))
                )
            }
            Some(value) => statement(shell, name, value),
        });
    }
    for (name, reason) in skipped {
        lines.push(comment(shell, &format!("skipped {name}: {reason}")));
    }
    let mut out = lines.join("\n");
    out.push('\n');
    out
}

fn comment(shell: Shell, text: &str) -> String {
    let text = text.replace(['\r', '\n'], " ");
    match shell {
        Shell::Pwsh | Shell::Bash => format!("# {text}"),
        Shell::Cmd => format!("@rem {}", text.replace('%', "%%")),
    }
}

/// The script that sets `updates` in `shell`, one statement per variable;
/// variables the shell cannot take are listed as comments after them.
pub fn render(shell: Shell, updates: &[(String, String)]) -> String {
    let mut statements = Vec::new();
    let mut skipped = Vec::new();
    for (name, value) in updates {
        match skip_reason(shell, name, value) {
            Some(reason) => skipped.push(comment(shell, &format!("skipped {name}: {reason}"))),
            None => statements.push(statement(shell, name, value)),
        }
    }
    let count = statements.len();
    let mut lines = vec![comment(
        shell,
        &format!(
            "envarly shell-sync: {count} variable{}",
            if count == 1 { "" } else { "s" }
        ),
    )];
    lines.extend(statements);
    lines.extend(skipped);
    let mut out = lines.join("\n");
    out.push('\n');
    out
}

/// The one-liner a user pastes into an open terminal: run an Envarly command
/// and evaluate its output there. `exe` is quoted for the shell, so a path
/// with spaces (`C:\Program Files\…`) works.
fn shell_command(shell: Shell, exe: &str, action: &str) -> String {
    match shell {
        Shell::Pwsh => format!(
            "& {} {action} --shell pwsh | Out-String | Invoke-Expression",
            pwsh_quote(exe)
        ),
        // MSYS runs `C:/…` paths; forward slashes avoid any backslash handling.
        Shell::Bash => format!(
            "eval \"$({} {action} --shell bash)\"",
            sh_quote(&exe.replace('\\', "/"))
        ),
        Shell::Cmd => format!(
            "\"{exe}\" {action} --shell cmd > \"%TEMP%\\envarly-sync.cmd\" && call \"%TEMP%\\envarly-sync.cmd\""
        ),
    }
}

/// One-liners for each shell, for the GUI's copy buttons.
#[derive(Debug, serde::Serialize, PartialEq, Eq)]
pub struct RefreshCommands {
    pub pwsh: String,
    pub bash: String,
    pub cmd: String,
}

pub fn refresh_commands(exe: &str) -> RefreshCommands {
    shell_commands(exe, "shell-sync")
}

// Only pass fixed actions and names validated by profile::check_name.
pub(crate) fn shell_commands(exe: &str, action: &str) -> RefreshCommands {
    RefreshCommands {
        pwsh: shell_command(Shell::Pwsh, exe, action),
        bash: shell_command(Shell::Bash, exe, action),
        cmd: shell_command(Shell::Cmd, exe, action),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn profile_commands_use_the_requested_action_for_each_shell() {
        for action in ["profile use java21", "profile off"] {
            let commands = shell_commands(r"C:\Program Files\envarly.exe", action);
            assert!(commands
                .pwsh
                .contains(&format!("' {action} --shell pwsh |")));
            assert!(commands.bash.contains(&format!("' {action} --shell bash)")));
            assert!(commands.cmd.contains(&format!("\" {action} --shell cmd >")));
        }
    }

    #[test]
    fn refresh_commands_quote_the_exe_path() {
        let commands = refresh_commands(r"C:\Program Files\Envarly's\envarly.exe");
        assert_eq!(
            commands.pwsh,
            r"& 'C:\Program Files\Envarly''s\envarly.exe' shell-sync --shell pwsh | Out-String | Invoke-Expression"
        );
        assert_eq!(
            commands.bash,
            r#"eval "$('C:/Program Files/Envarly'\''s/envarly.exe' shell-sync --shell bash)""#
        );
        assert_eq!(
            commands.cmd,
            r#""C:\Program Files\Envarly's\envarly.exe" shell-sync --shell cmd > "%TEMP%\envarly-sync.cmd" && call "%TEMP%\envarly-sync.cmd""#
        );
    }

    fn pair(name: &str, value: &str) -> (String, String) {
        (name.to_string(), value.to_string())
    }

    #[test]
    fn select_keeps_only_values_the_shell_lacks_unless_all() {
        let values = [pair("Same", "1"), pair("Changed", "new"), pair("New", "x")];
        let current = |name: &str| match name.to_ascii_uppercase().as_str() {
            "SAME" => Some("1".to_string()),
            "CHANGED" => Some("old".to_string()),
            _ => None,
        };
        assert_eq!(
            select(&values, &current, false),
            vec![pair("Changed", "new"), pair("New", "x")]
        );
        assert_eq!(select(&values, &current, true).len(), 3);
    }

    #[test]
    fn pwsh_quotes_every_kind_of_single_quote() {
        assert_eq!(pwsh_quote("it's"), "'it''s'");
        assert_eq!(pwsh_quote("a\u{2019}b"), "'a\u{2019}\u{2019}b'");
        assert_eq!(pwsh_quote("$(evil) `n \"x\""), "'$(evil) `n \"x\"'");
        assert_eq!(
            render(Shell::Pwsh, &[pair("JAVA_HOME", r"C:\jdk")]),
            "# envarly shell-sync: 1 variable\n\
             [Environment]::SetEnvironmentVariable('JAVA_HOME', 'C:\\jdk')\n"
        );
    }

    #[test]
    fn pwsh_skips_psmodulepath() {
        assert!(render(Shell::Pwsh, &[pair("PSModulePath", "x")])
            .contains("# skipped PSModulePath: PowerShell builds it at startup"));
    }

    #[test]
    fn sh_quotes_so_nothing_is_evaluated() {
        assert_eq!(sh_quote("it's"), r"'it'\''s'");
        assert_eq!(
            render(Shell::Bash, &[pair("X", "$(rm -rf ~) `id` \"q\"\nline2")]),
            "# envarly shell-sync: 1 variable\n\
             export X='$(rm -rf ~) `id` \"q\"\nline2'\n"
        );
    }

    #[test]
    fn bash_skips_names_it_cannot_hold() {
        let out = render(
            Shell::Bash,
            &[pair("ProgramFiles(x86)", "x"), pair("_ok1", "y")],
        );
        assert!(out.contains("# skipped ProgramFiles(x86): not a valid shell variable name"));
        assert!(out.contains("export _ok1='y'"));
    }

    #[test]
    fn bash_converts_path_and_keeps_msys_directories() {
        let out = render(Shell::Bash, &[pair("Path", r"C:\a;;C:\it's;")]);
        assert!(out.contains(r"$(cygpath -u -p 'C:\a;C:\it'\''s')"));
        assert!(out.contains("grep -v -e '^/[A-Za-z]/' -e '^$'"));
        assert!(out.contains("${__envarly_own:+$__envarly_own:}"));
    }

    #[test]
    fn cmd_escapes_a_quote_so_it_cannot_end_the_value() {
        // Quoted as `@set "A=a"&calc"`, cmd would set A=a and run calc.
        assert_eq!(cmd_set("A", r#"a"&calc"#), r#"@set A=a^"^&calc"#);
        assert_eq!(
            cmd_set("Path", r#""C:\Program Files\x";C:\y <z> "#),
            r#"@set Path=^"C:\Program Files\x^";C:\y ^<z^> "#
        );
    }

    #[test]
    fn cmd_doubles_percent_and_skips_line_breaks() {
        assert_eq!(cmd_set("A", r"100% & ^x|y"), r"@set A=100%% ^& ^^x^|y");
        let out = render(Shell::Cmd, &[pair("ML", "a\nb"), pair("P", "%PATH%")]);
        assert_eq!(
            out,
            "@rem envarly shell-sync: 1 variable\n\
             @set P=%%PATH%%\n\
             @rem skipped ML: cmd cannot set a line break\n"
        );
    }

    #[test]
    fn script_removes_variables_in_each_shell() {
        let changes = [
            ("A".to_string(), None),
            ("B".to_string(), Some("x".to_string())),
        ];
        let skipped = [("C(x)".to_string(), "not a valid shell variable name")];
        assert_eq!(
            script(Shell::Pwsh, "t", &changes, &[], false),
            "# t\n\
             Remove-Item -LiteralPath 'Env:\\A' -ErrorAction Ignore\n\
             [Environment]::SetEnvironmentVariable('B', 'x')\n"
        );
        assert_eq!(
            script(Shell::Bash, "t", &changes, &skipped, false),
            "# t\nunset A\nexport B='x'\n# skipped C(x): not a valid shell variable name\n"
        );
        assert_eq!(
            script(Shell::Cmd, "t", &changes, &[], false),
            "@rem t\n@set A=\n@set B=x\n"
        );
    }

    #[test]
    fn script_with_whole_path_replaces_all_of_bash_path() {
        let changes = [(
            "PATH".to_string(),
            Some(r"C:\a;;C:\Program Files\Git\usr\bin".to_string()),
        )];
        assert_eq!(
            script(Shell::Bash, "t", &changes, &[], true),
            r#"# t
export PATH="$(cygpath -u -p 'C:\a;C:\Program Files\Git\usr\bin')"
"#
        );
        assert!(script(Shell::Bash, "t", &changes, &[], false).contains("__envarly_own"));
        assert!(script(Shell::Pwsh, "t", &changes, &[], true)
            .contains("SetEnvironmentVariable('PATH', "));
    }
}
