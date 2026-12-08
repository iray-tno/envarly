//! Read-only inspection of a running process's environment, compared with
//! what the registry would give a new process. Answers "why does this
//! terminal / editor still see the old PATH?".
//!
//! Parsing the environment block and comparing it are pure and tested on any
//! OS. Reading another process (Windows only) opens it with query and
//! memory-read rights only and never writes to it.
#![cfg_attr(not(windows), allow(dead_code))]

use serde::Serialize;

/// Variables Windows or the logon session puts in every process. A process
/// having them while the registry does not is expected, so they are listed
/// apart from the variables the process (or its parent) set itself.
const WINDOWS_PROVIDED: &[&str] = &[
    "ALLUSERSPROFILE",
    "APPDATA",
    "COMMONPROGRAMFILES",
    "COMMONPROGRAMFILES(X86)",
    "COMMONPROGRAMW6432",
    "COMPUTERNAME",
    "HOMEDRIVE",
    "HOMEPATH",
    "LOCALAPPDATA",
    "LOGONSERVER",
    "NUMBER_OF_PROCESSORS",
    "ONEDRIVE",
    "ONEDRIVECONSUMER",
    "ONEDRIVECOMMERCIAL",
    "PROCESSOR_ARCHITECTURE",
    "PROCESSOR_IDENTIFIER",
    "PROCESSOR_LEVEL",
    "PROCESSOR_REVISION",
    "PROGRAMDATA",
    "PROGRAMFILES",
    "PROGRAMFILES(X86)",
    "PROGRAMW6432",
    "PUBLIC",
    "SESSIONNAME",
    "SYSTEMDRIVE",
    "SYSTEMROOT",
    "USERDOMAIN",
    "USERDOMAIN_ROAMINGPROFILE",
    "USERNAME",
    "USERPROFILE",
];

/// The variables of a Windows environment block: UTF-16 `NAME=value`
/// strings, each NUL-terminated, ending at an empty string. Entries whose
/// name starts with `=` (cmd's per-drive directories, `=C:=C:\…`) are not
/// variables and are skipped.
pub fn parse_env_block(block: &[u16]) -> Vec<(String, String)> {
    let mut vars = Vec::new();
    for entry in block.split(|&c| c == 0) {
        if entry.is_empty() {
            break;
        }
        let entry = String::from_utf16_lossy(entry);
        if entry.starts_with('=') {
            continue;
        }
        if let Some((name, value)) = entry.split_once('=') {
            vars.push((name.to_string(), value.to_string()));
        }
    }
    vars
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StaleVar {
    pub name: String,
    pub process_value: String,
    pub registry_value: String,
    /// For `;` lists, which entries differ (see `entry_changes`).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub entries: Option<EntryChanges>,
}

/// The entries of a stale `;` list that only one side has. Both lists are
/// empty when only the order changed.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EntryChanges {
    pub registry_only: Vec<String>,
    pub process_only: Vec<String>,
}

/// How a process's environment differs from the registry's effective one.
#[derive(Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessEnvDiff {
    /// In both, with a different value: the process started before a change.
    pub stale: Vec<StaleVar>,
    /// In the registry but not the process: added after it started.
    pub missing: Vec<(String, String)>,
    /// Only in the process, and not one Windows provides: set by the
    /// process itself or by whatever launched it (a shell, an IDE, mise, …).
    pub process_only: Vec<(String, String)>,
    /// Only in the process, provided by Windows (`USERNAME`, `APPDATA`, …).
    pub windows_provided: Vec<String>,
}

impl ProcessEnvDiff {
    pub fn is_current(&self) -> bool {
        self.stale.is_empty() && self.missing.is_empty()
    }
}

/// Compares a process's variables with the registry's effective values
/// (`diagnostics::effective_values`). Names compare case-insensitively, as
/// Windows does. Each list is sorted by name.
pub fn compare(process: &[(String, String)], registry: &[(String, String)]) -> ProcessEnvDiff {
    let find = |list: &[(String, String)], name: &str| {
        list.iter()
            .find(|(n, _)| n.eq_ignore_ascii_case(name))
            .map(|(_, v)| v.clone())
    };
    let mut diff = ProcessEnvDiff::default();
    for (name, registry_value) in registry {
        match find(process, name) {
            Some(process_value) if !same_value(&process_value, registry_value) => {
                let entries = entry_changes(&process_value, registry_value).map(
                    |(registry_only, process_only)| EntryChanges {
                        registry_only: registry_only.into_iter().map(String::from).collect(),
                        process_only: process_only.into_iter().map(String::from).collect(),
                    },
                );
                diff.stale.push(StaleVar {
                    name: name.clone(),
                    process_value,
                    registry_value: registry_value.clone(),
                    entries,
                })
            }
            Some(_) => {}
            None => diff.missing.push((name.clone(), registry_value.clone())),
        }
    }
    for (name, value) in process {
        if find(registry, name).is_some() {
            continue;
        }
        if WINDOWS_PROVIDED.contains(&name.to_ascii_uppercase().as_str()) {
            diff.windows_provided.push(name.clone());
        } else {
            diff.process_only.push((name.clone(), value.clone()));
        }
    }
    diff.stale.sort_by_key(|s| s.name.to_lowercase());
    diff.missing.sort_by_key(|(n, _)| n.to_lowercase());
    diff.process_only.sort_by_key(|(n, _)| n.to_lowercase());
    diff.windows_provided.sort_by_key(|n| n.to_lowercase());
    diff
}

/// An entry of an already-expanded `;` list as Windows resolves it: trimmed,
/// without a trailing slash, case-insensitive (`diagnostics::path_key`
/// without the expansion step).
fn entry_key(entry: &str) -> String {
    entry.trim().trim_end_matches(['\\', '/']).to_lowercase()
}

fn keyed_entries(value: &str) -> Vec<(String, &str)> {
    value
        .split(';')
        .filter(|e| !e.trim().is_empty())
        .map(|e| (entry_key(e), e))
        .collect()
}

/// Whether a process value and a registry value mean the same thing. `;`
/// lists match when they hold equivalent entries in the same order, so the
/// spelling a launcher rewrote (Git Bash drops trailing `\`) is not stale.
fn same_value(process: &str, registry: &str) -> bool {
    if process == registry {
        return true;
    }
    if !process.contains(';') && !registry.contains(';') {
        return false;
    }
    let keys = |v| keyed_entries(v).into_iter().map(|(k, _)| k);
    keys(process).eq(keys(registry))
}

/// For two `;` lists, the entries only in `registry` and the entries only in
/// `process`, compared as `entry_key`s, each in its own order. Both are empty
/// when only the order differs. `None` unless both hold a `;`.
pub fn entry_changes<'a>(
    process: &'a str,
    registry: &'a str,
) -> Option<(Vec<&'a str>, Vec<&'a str>)> {
    if !process.contains(';') || !registry.contains(';') {
        return None;
    }
    let (process, registry) = (keyed_entries(process), keyed_entries(registry));
    let only = |a: &[(String, &'a str)], b: &[(String, &'a str)]| {
        a.iter()
            .enumerate()
            .filter(|&(i, (k, _))| {
                !b.iter().any(|(other, _)| other == k) && !a[..i].iter().any(|(e, _)| e == k)
            })
            .map(|(_, &(_, e))| e)
            .collect()
    };
    Some((only(&registry, &process), only(&process, &registry)))
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessInfo {
    pub pid: u32,
    pub parent_pid: u32,
    pub name: String,
}

/// The processes whose name contains `query` (any case), or whose PID is
/// `query`.
pub fn filter_processes<'a>(processes: &'a [ProcessInfo], query: &str) -> Vec<&'a ProcessInfo> {
    let query = query.trim();
    if let Ok(pid) = query.parse::<u32>() {
        return processes.iter().filter(|p| p.pid == pid).collect();
    }
    let lower = query.to_lowercase();
    processes
        .iter()
        .filter(|p| p.name.to_lowercase().contains(&lower))
        .collect()
}

#[cfg(windows)]
pub use windows_impl::{list_processes, read_process_env};

#[cfg(windows)]
mod windows_impl {
    use super::{parse_env_block, ProcessInfo};
    use crate::error::EnvarlyError;
    use std::ffi::c_void;
    use windows_sys::Wdk::System::Threading::{NtQueryInformationProcess, ProcessBasicInformation};
    use windows_sys::Win32::Foundation::{CloseHandle, HANDLE, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::Debug::ReadProcessMemory;
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };
    use windows_sys::Win32::System::Threading::{
        IsWow64Process, OpenProcess, PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_VM_READ,
    };

    fn error(message: String) -> EnvarlyError {
        EnvarlyError::Process(message)
    }

    /// Closes the handle when dropped.
    struct Handle(HANDLE);
    impl Drop for Handle {
        fn drop(&mut self) {
            unsafe { CloseHandle(self.0) };
        }
    }

    /// Every process this session can see, by PID.
    pub fn list_processes() -> Result<Vec<ProcessInfo>, EnvarlyError> {
        let snapshot = unsafe { CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) };
        if snapshot == INVALID_HANDLE_VALUE {
            return Err(error(format!(
                "cannot list processes: {}",
                std::io::Error::last_os_error()
            )));
        }
        let snapshot = Handle(snapshot);
        let mut entry: PROCESSENTRY32W = unsafe { std::mem::zeroed() };
        entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
        let mut processes = Vec::new();
        let mut ok = unsafe { Process32FirstW(snapshot.0, &mut entry) };
        while ok != 0 {
            let len = entry
                .szExeFile
                .iter()
                .position(|&c| c == 0)
                .unwrap_or(entry.szExeFile.len());
            processes.push(ProcessInfo {
                pid: entry.th32ProcessID,
                parent_pid: entry.th32ParentProcessID,
                name: String::from_utf16_lossy(&entry.szExeFile[..len]),
            });
            ok = unsafe { Process32NextW(snapshot.0, &mut entry) };
        }
        processes.sort_by_key(|p| p.pid);
        Ok(processes)
    }

    /// `PROCESS_BASIC_INFORMATION`, declared here so only the PEB address is
    /// needed from it.
    #[repr(C)]
    struct BasicInformation {
        exit_status: i32,
        peb_base_address: usize,
        affinity_mask: usize,
        base_priority: i32,
        unique_process_id: usize,
        inherited_from_unique_process_id: usize,
    }

    // Offsets in the 64-bit PEB and RTL_USER_PROCESS_PARAMETERS (Windows 10+).
    const PEB_PROCESS_PARAMETERS: usize = 0x20;
    const PARAMS_ENVIRONMENT: usize = 0x80;
    const PARAMS_ENVIRONMENT_SIZE: usize = 0x3F0;
    /// No real environment block is this large (the limit is 32,767 chars).
    const MAX_BLOCK_BYTES: usize = 1 << 20;

    fn read(process: HANDLE, address: usize, buffer: &mut [u8]) -> bool {
        let mut read = 0usize;
        let ok = unsafe {
            ReadProcessMemory(
                process,
                address as *const c_void,
                buffer.as_mut_ptr().cast(),
                buffer.len(),
                &mut read,
            )
        };
        ok != 0 && read == buffer.len()
    }

    fn read_usize(process: HANDLE, address: usize) -> Option<usize> {
        let mut bytes = [0u8; std::mem::size_of::<usize>()];
        read(process, address, &mut bytes).then(|| usize::from_ne_bytes(bytes))
    }

    /// The environment variables of process `pid`, read from its memory.
    pub fn read_process_env(pid: u32) -> Result<Vec<(String, String)>, EnvarlyError> {
        if cfg!(not(target_pointer_width = "64")) {
            return Err(error(
                "reading another process needs a 64-bit Envarly".into(),
            ));
        }
        let raw =
            unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_VM_READ, 0, pid) };
        if raw.is_null() {
            return Err(error(format!(
                "cannot open process {pid}: {} (elevated and protected processes need Envarly to run as administrator, and some cannot be read at all)",
                std::io::Error::last_os_error()
            )));
        }
        let process = Handle(raw);

        let mut wow64 = 0;
        if unsafe { IsWow64Process(process.0, &mut wow64) } != 0 && wow64 != 0 {
            return Err(error(format!(
                "process {pid} is a 32-bit process; reading its environment is not supported"
            )));
        }

        let mut info: BasicInformation = unsafe { std::mem::zeroed() };
        let status = unsafe {
            NtQueryInformationProcess(
                process.0,
                ProcessBasicInformation,
                (&mut info as *mut BasicInformation).cast(),
                std::mem::size_of::<BasicInformation>() as u32,
                std::ptr::null_mut(),
            )
        };
        if status < 0 || info.peb_base_address == 0 {
            return Err(error(format!(
                "cannot query process {pid} (status {status:#x})"
            )));
        }

        let unreadable = || error(format!("cannot read the environment of process {pid}"));
        let params = read_usize(process.0, info.peb_base_address + PEB_PROCESS_PARAMETERS)
            .filter(|&p| p != 0)
            .ok_or_else(unreadable)?;
        let env = read_usize(process.0, params + PARAMS_ENVIRONMENT)
            .filter(|&p| p != 0)
            .ok_or_else(unreadable)?;
        let size = read_usize(process.0, params + PARAMS_ENVIRONMENT_SIZE).unwrap_or(0);

        let bytes = if size > 0 && size <= MAX_BLOCK_BYTES {
            let mut bytes = vec![0u8; size];
            if !read(process.0, env, &mut bytes) {
                return Err(unreadable());
            }
            bytes
        } else {
            read_until_double_nul(process.0, env).ok_or_else(unreadable)?
        };
        Ok(parse_env_block(&to_units(&bytes)))
    }

    /// Little-endian UTF-16 code units.
    fn to_units(bytes: &[u8]) -> Vec<u16> {
        bytes
            .as_chunks::<2>()
            .0
            .iter()
            .map(|pair| u16::from_le_bytes(*pair))
            .collect()
    }

    /// Fallback when the block's size is not recorded: read a page at a time
    /// until the terminating empty string.
    fn read_until_double_nul(process: HANDLE, start: usize) -> Option<Vec<u8>> {
        const CHUNK: usize = 4096;
        let mut bytes = Vec::new();
        while bytes.len() < MAX_BLOCK_BYTES {
            let mut chunk = vec![0u8; CHUNK];
            if !read(process, start + bytes.len(), &mut chunk) {
                return (!bytes.is_empty()).then_some(bytes);
            }
            bytes.extend_from_slice(&chunk);
            if to_units(&bytes).windows(2).any(|w| w == [0, 0]) {
                return Some(bytes);
            }
        }
        Some(bytes)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn block(entries: &[&str]) -> Vec<u16> {
        let mut out = Vec::new();
        for entry in entries {
            out.extend(entry.encode_utf16());
            out.push(0);
        }
        out.push(0);
        out
    }

    fn pair(name: &str, value: &str) -> (String, String) {
        (name.to_string(), value.to_string())
    }

    #[test]
    fn parses_an_environment_block() {
        let parsed = parse_env_block(&block(&[
            r"=C:=C:\work",
            r"Path=C:\a;C:\b",
            "EMPTY=",
            "EQ=a=b",
            "日本=値",
        ]));
        assert_eq!(
            parsed,
            vec![
                pair("Path", r"C:\a;C:\b"),
                pair("EMPTY", ""),
                pair("EQ", "a=b"),
                pair("日本", "値"),
            ]
        );
    }

    #[test]
    fn stops_at_the_empty_string() {
        let mut data = block(&["A=1"]);
        data.extend("B=2".encode_utf16());
        assert_eq!(parse_env_block(&data), vec![pair("A", "1")]);
    }

    #[test]
    fn compare_sorts_differences_into_kinds() {
        let process = [
            pair("PATH", r"C:\old"),
            pair("JAVA_HOME", r"C:\jdk"),
            pair("USERNAME", "me"),
            pair("VIRTUAL_ENV", r"C:\venv"),
            pair("REMOVED", "x"),
        ];
        let registry = [
            pair("Path", r"C:\new"),
            pair("java_home", r"C:\jdk"),
            pair("NEW_VAR", "1"),
        ];
        let diff = compare(&process, &registry);
        assert_eq!(
            diff.stale,
            vec![StaleVar {
                name: "Path".into(),
                process_value: r"C:\old".into(),
                registry_value: r"C:\new".into(),
                entries: None,
            }]
        );
        assert_eq!(diff.missing, vec![pair("NEW_VAR", "1")]);
        assert_eq!(
            diff.process_only,
            vec![pair("REMOVED", "x"), pair("VIRTUAL_ENV", r"C:\venv")]
        );
        assert_eq!(diff.windows_provided, vec!["USERNAME".to_string()]);
        assert!(!diff.is_current());
    }

    #[test]
    fn compare_reports_a_current_process() {
        let vars = [pair("A", "1")];
        assert!(compare(&vars, &vars).is_current());
    }

    #[test]
    fn equivalent_lists_are_not_stale() {
        let registry = [pair("Path", r"C:\Windows;C:\Program Files\dotnet\;")];
        let respelled = [pair("PATH", r"c:\windows;C:\Program Files\dotnet")];
        assert!(compare(&respelled, &registry).is_current());

        let reordered = [pair("Path", r"C:\Program Files\dotnet;C:\Windows")];
        let stale = compare(&reordered, &registry).stale;
        assert_eq!(stale.len(), 1);
        assert_eq!(
            stale[0].entries,
            Some(EntryChanges {
                registry_only: vec![],
                process_only: vec![],
            })
        );
        // A plain value still compares exactly.
        let plain = compare(&[pair("A", "x")], &[pair("A", "X")]);
        assert_eq!(plain.stale.len(), 1);
    }

    #[test]
    fn entry_changes_ignore_spelling() {
        let process = r"C:\Windows;c:\tools\;C:\old";
        let registry = r"C:\Windows\;C:\Tools;C:\new";
        assert_eq!(
            entry_changes(process, registry),
            Some((vec![r"C:\new"], vec![r"C:\old"]))
        );
        assert_eq!(
            entry_changes(r"C:\b;C:\a", r"C:\a;C:\b"),
            Some((vec![], vec![]))
        );
        // A repeated entry is listed once.
        assert_eq!(
            entry_changes(r"C:\x;C:\a;c:\x\", r"C:\a;"),
            Some((vec![], vec![r"C:\x"]))
        );
        assert_eq!(entry_changes("x", "y;z"), None);
    }

    #[test]
    fn filter_by_pid_or_name() {
        let processes = vec![
            ProcessInfo {
                pid: 10,
                parent_pid: 1,
                name: "pwsh.exe".into(),
            },
            ProcessInfo {
                pid: 20,
                parent_pid: 1,
                name: "Code.exe".into(),
            },
        ];
        let pids = |q: &str| {
            filter_processes(&processes, q)
                .iter()
                .map(|p| p.pid)
                .collect::<Vec<_>>()
        };
        assert_eq!(pids("20"), vec![20]);
        assert_eq!(pids("code"), vec![20]);
        assert_eq!(pids(".exe"), vec![10, 20]);
        assert!(pids("nope").is_empty());
    }
}
