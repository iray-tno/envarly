//! File operations for the profile editor. Keep the original TOML, including
//! comments and ordering, and reject edits based on a stale copy.
#![cfg_attr(not(windows), allow(dead_code))]

use crate::{profile, secrets};
use serde::Serialize;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

#[derive(Serialize, Debug)]
pub struct Summary {
    name: String,
    description: Option<String>,
    error: Option<String>,
}

pub fn file(dir: &Path, name: &str) -> Result<PathBuf, String> {
    profile::check_name(name).map_err(|e| e.to_string())?;
    let path = profile::profile_path(dir, name);
    if !fs::symlink_metadata(&path)
        .map_err(|e| e.to_string())?
        .is_file()
    {
        return Err(format!("{name}.toml is not a regular file"));
    }
    Ok(path)
}

pub fn read(dir: &Path, name: &str) -> Result<String, String> {
    fs::read_to_string(file(dir, name)?).map_err(|e| e.to_string())
}

pub fn list(dir: &Path) -> Result<Vec<Summary>, String> {
    let names = profile::list(dir).map_err(|e| e.to_string())?;
    Ok(names
        .into_iter()
        .map(|name| {
            let result =
                read(dir, &name).and_then(|text| profile::parse(&text).map_err(|e| e.to_string()));
            match result {
                Ok(p) => Summary {
                    name,
                    description: p.description,
                    error: None,
                },
                Err(error) => Summary {
                    name,
                    description: None,
                    error: Some(error),
                },
            }
        })
        .collect())
}

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Inspection {
    description: Option<String>,
    has_secrets: bool,
}

pub fn inspect(text: &str) -> Result<Inspection, String> {
    let p = profile::parse(text).map_err(|e| e.to_string())?;
    let has_secrets = p
        .set
        .iter()
        .any(|(name, value)| secrets::is_secret(name, value))
        || p.path
            .prepend
            .iter()
            .chain(&p.path.append)
            .chain(&p.path.remove)
            .any(|value| secrets::is_secret_value(value));
    Ok(Inspection {
        description: p.description,
        has_secrets,
    })
}

pub fn save(dir: &Path, name: &str, text: &str, original: Option<&str>) -> Result<(), String> {
    profile::check_name(name).map_err(|e| e.to_string())?;
    profile::parse(text).map_err(|e| e.to_string())?;
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let path = profile::profile_path(dir, name);
    let mut tmp = tempfile::NamedTempFile::new_in(dir).map_err(|e| e.to_string())?;
    tmp.write_all(text.as_bytes()).map_err(|e| e.to_string())?;
    tmp.as_file().sync_all().map_err(|e| e.to_string())?;
    if let Some(previous) = original {
        if read(dir, name)? != previous {
            return Err(format!(
                "{name}.toml changed on disk. Reopen it before saving."
            ));
        }
        tmp.persist(path).map_err(|e| e.error.to_string())?;
    } else {
        tmp.persist_noclobber(path)
            .map_err(|e| e.error.to_string())?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preserves_source_and_refuses_invalid_duplicate_or_stale_saves() {
        let temp = tempfile::tempdir().unwrap();
        let dir = &temp.path().join("profiles");
        assert!(list(dir).unwrap().is_empty());
        let text = "# keep me\ndescription = 'Tools'\nunset = ['OLD']\n[set]\nA = '1'\n[path]\nprepend = ['C:\\tools']\nappend = ['D:\\bin']\nremove = ['C:\\old']\n";
        save(dir, "dev", text, None).unwrap();
        assert!(save(dir, "dev", "", None).is_err());
        assert!(save(dir, "dev", "[set]\nPATH = 'bad'", Some(text)).is_err());
        assert!(save(dir, "../escape", "", None).is_err());
        assert!(read(dir, "../escape").is_err());
        assert_eq!(read(dir, "dev").unwrap(), text);
        fs::write(dir.join("broken.toml"), "[set").unwrap();
        let rows = list(dir).unwrap();
        assert!(rows[0].error.is_some());
        assert_eq!(rows[1].description.as_deref(), Some("Tools"));
        save(dir, "dev", "unset = ['A']", Some(text)).unwrap();
        assert!(save(dir, "dev", "", Some(text)).is_err());
        assert_eq!(read(dir, "dev").unwrap(), "unset = ['A']");
        save(dir, "broken", text, Some("[set")).unwrap();
        assert!(list(dir).unwrap().iter().all(|row| row.error.is_none()));
    }

    #[test]
    fn warns_on_secret_names_and_values_after_toml_decoding() {
        assert!(inspect("[set]\nGITHUB_TOKEN = 'x'").unwrap().has_secrets);
        assert!(
            inspect("[set]\nX = 'ghp_abcdefghijklmnopqrstuvwxyz1234567890'")
                .unwrap()
                .has_secrets
        );
        assert!(!inspect("[set]\nJAVA_HOME = 'C:\\jdk'").unwrap().has_secrets);
    }
}
