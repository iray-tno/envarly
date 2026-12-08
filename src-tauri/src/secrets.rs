//! Whether a variable holds a secret, so CLI output can mask it. Mirrors the
//! detection in `src/lib/secrets.ts` (keep the two in sync): a well-known
//! name, a name containing a secret keyword, or a value shaped like a known
//! token. Only the yes/no answer is needed here, not the service label, so a
//! prefix rule such as `GITHUB_` + keyword reduces to the keyword rule.
#![cfg_attr(not(windows), allow(dead_code))]

/// What CLI output shows instead of a secret value.
pub const MASK: &str = "********";

/// Well-known names that are secrets even without a keyword in them
/// (`EXACT` in `secrets.ts`).
const EXACT: &[&str] = &[
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
    "AWS_SESSION_TOKEN",
    "GITHUB_TOKEN",
    "GH_TOKEN",
    "GITLAB_TOKEN",
    "NPM_TOKEN",
    "NPM_AUTH_TOKEN",
    "OPENAI_API_KEY",
    "CODEX_API_KEY",
    "CODEX_ACCESS_TOKEN",
    "ANTHROPIC_API_KEY",
    "ANTHROPIC_AUTH_TOKEN",
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "ANTIGRAVITY_API_KEY",
    "HF_TOKEN",
    "GROQ_API_KEY",
    "DEEPSEEK_API_KEY",
    "MISTRAL_API_KEY",
    "COHERE_API_KEY",
    "LANGCHAIN_API_KEY",
    "STRIPE_SECRET_KEY",
    "STRIPE_PUBLISHABLE_KEY",
    "SLACK_TOKEN",
    "SLACK_BOT_TOKEN",
    "DISCORD_TOKEN",
    "DATABASE_URL",
    "DB_PASSWORD",
    "DB_URL",
    "REDIS_URL",
    "MONGO_URL",
    "MONGODB_URI",
    "SENTRY_DSN",
];

/// `SECRET_KEYWORDS` in `secrets.ts`.
const KEYWORDS: &[&str] = &[
    "SECRET",
    "TOKEN",
    "PASSWORD",
    "PASSWD",
    "API_KEY",
    "APIKEY",
    "PRIVATE_KEY",
    "ACCESS_KEY",
    "AUTH_KEY",
    "SIGNING_KEY",
    "CREDENTIAL",
    "WEBHOOK",
    "DSN",
    "AUTH_TOKEN",
];

#[derive(Clone, Copy)]
enum Chars {
    /// `[A-Za-z0-9]`
    Alnum,
    /// `[A-Za-z0-9_]`
    AlnumUnderscore,
    /// `[A-Za-z0-9-]`
    AlnumDash,
    /// `[A-Za-z0-9_-]`
    AlnumUnderscoreDash,
    /// `[A-Z0-9]`
    UpperDigit,
    /// `[a-z0-9]`
    LowerDigit,
}

impl Chars {
    fn allows(self, c: char) -> bool {
        match self {
            Chars::Alnum => c.is_ascii_alphanumeric(),
            Chars::AlnumUnderscore => c.is_ascii_alphanumeric() || c == '_',
            Chars::AlnumDash => c.is_ascii_alphanumeric() || c == '-',
            Chars::AlnumUnderscoreDash => c.is_ascii_alphanumeric() || c == '_' || c == '-',
            Chars::UpperDigit => c.is_ascii_uppercase() || c.is_ascii_digit(),
            Chars::LowerDigit => c.is_ascii_lowercase() || c.is_ascii_digit(),
        }
    }
}

/// `^prefix[chars]{len,}$`, or `{len}` exactly when `exact`.
struct Token {
    prefix: &'static str,
    chars: Chars,
    len: usize,
    exact: bool,
}

const fn at_least(prefix: &'static str, chars: Chars, len: usize) -> Token {
    Token {
        prefix,
        chars,
        len,
        exact: false,
    }
}

const fn exactly(prefix: &'static str, chars: Chars, len: usize) -> Token {
    Token {
        prefix,
        chars,
        len,
        exact: true,
    }
}

/// `VALUE_PATTERNS` in `secrets.ts`, except SendGrid's two-part key, which
/// [`is_sendgrid_key`] checks.
const TOKENS: &[Token] = {
    use Chars::*;
    &[
        // GitHub
        at_least("ghp_", AlnumUnderscore, 20),
        at_least("gho_", AlnumUnderscore, 20),
        at_least("ghs_", AlnumUnderscore, 20),
        at_least("ghr_", AlnumUnderscore, 20),
        at_least("github_pat_", AlnumUnderscore, 20),
        // GitLab
        at_least("glpat-", AlnumUnderscoreDash, 20),
        at_least("gloas-", AlnumUnderscoreDash, 20),
        at_least("glcbt-", AlnumUnderscoreDash, 20),
        at_least("glptt-", AlnumUnderscoreDash, 20),
        at_least("glagent-", AlnumUnderscoreDash, 20),
        at_least("glft-", AlnumUnderscoreDash, 20),
        // Slack
        at_least("xoxb-", AlnumDash, 30),
        at_least("xoxp-", AlnumDash, 60),
        at_least("xapp-", AlnumUnderscoreDash, 50),
        at_least("xoxa-", AlnumUnderscoreDash, 50),
        at_least("xoxr-", AlnumUnderscoreDash, 50),
        // Anthropic, OpenAI
        at_least("sk-ant-", AlnumUnderscoreDash, 30),
        at_least("sk-proj-", AlnumUnderscoreDash, 30),
        exactly("sk-", Alnum, 48),
        // Stripe
        at_least("sk_live_", Alnum, 24),
        at_least("sk_test_", Alnum, 24),
        at_least("rk_live_", Alnum, 24),
        at_least("rk_test_", Alnum, 24),
        // AWS access key IDs
        exactly("AKIA", UpperDigit, 16),
        exactly("ASIA", UpperDigit, 16),
        exactly("AROA", UpperDigit, 16),
        exactly("AIDA", UpperDigit, 16),
        exactly("AIPA", UpperDigit, 16),
        exactly("ANPA", UpperDigit, 16),
        exactly("ANVA", UpperDigit, 16),
        exactly("APKA", UpperDigit, 16),
        // Google Cloud OAuth access token
        at_least("ya29.", AlnumUnderscoreDash, 100),
        // npm, PyPI, Hugging Face, Databricks
        at_least("npm_", Alnum, 36),
        at_least("pypi-", AlnumUnderscoreDash, 32),
        at_least("hf_", Alnum, 30),
        exactly("dapi", LowerDigit, 32),
        // HashiCorp Vault
        at_least("hvs.", AlnumUnderscoreDash, 80),
        at_least("hvb.", AlnumUnderscoreDash, 80),
        at_least("hvr.", AlnumUnderscoreDash, 80),
        // Shopify
        at_least("shpat_", Alnum, 32),
        at_least("shpss_", Alnum, 32),
        at_least("shppa_", Alnum, 32),
        at_least("shpca_", Alnum, 32),
        // PlanetScale
        at_least("pscale_tkn_", AlnumUnderscore, 32),
    ]
};

fn matches_token(value: &str, token: &Token) -> bool {
    let Some(rest) = value.strip_prefix(token.prefix) else {
        return false;
    };
    let count = rest.chars().count();
    let long_enough = if token.exact {
        count == token.len
    } else {
        count >= token.len
    };
    long_enough && rest.chars().all(|c| token.chars.allows(c))
}

/// `^SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$`
fn is_sendgrid_key(value: &str) -> bool {
    let Some(rest) = value.strip_prefix("SG.") else {
        return false;
    };
    let Some((id, key)) = rest.split_once('.') else {
        return false;
    };
    let part = |s: &str, len: usize| {
        s.len() == len && s.chars().all(|c| Chars::AlnumUnderscoreDash.allows(c))
    };
    part(id, 22) && part(key, 43)
}

/// Whether the name alone marks a secret (`detectSecret` in `secrets.ts`).
pub fn is_secret_name(name: &str) -> bool {
    let upper = name.to_ascii_uppercase();
    EXACT.contains(&upper.as_str()) || KEYWORDS.iter().any(|kw| upper.contains(kw))
}

/// Whether the value looks like a known token (`detectSecretByValue`).
pub fn is_secret_value(value: &str) -> bool {
    // Short values are never meaningful tokens.
    if value.chars().count() < 10 {
        return false;
    }
    TOKENS.iter().any(|t| matches_token(value, t)) || is_sendgrid_key(value)
}

/// `resolveSecret` in `secrets.ts`, as a yes/no.
pub fn is_secret(name: &str, value: &str) -> bool {
    is_secret_name(name) || is_secret_value(value)
}

/// `value`, or [`MASK`] when it is a secret and `show` is false.
pub fn shown<'a>(name: &str, value: &'a str, show: bool) -> &'a str {
    if !show && !value.is_empty() && is_secret(name, value) {
        MASK
    } else {
        value
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Cases from src/lib/secrets.test.ts.

    #[test]
    fn well_known_names_any_case() {
        for name in [
            "AWS_ACCESS_KEY_ID",
            "GITHUB_TOKEN",
            "OPENAI_API_KEY",
            "DATABASE_URL",
            "STRIPE_PUBLISHABLE_KEY",
            "MONGODB_URI",
            "github_token",
            "Openai_Api_Key",
        ] {
            assert!(is_secret_name(name), "{name}");
        }
    }

    #[test]
    fn names_with_a_secret_keyword() {
        for name in [
            "GITHUB_SECRET",
            "AWS_PRIVATE_KEY",
            "GOOGLE_AUTH_TOKEN",
            "MY_PASSWORD",
            "APP_SECRET",
            "X_API_KEY",
            "DEPLOY_TOKEN",
        ] {
            assert!(is_secret_name(name), "{name}");
        }
    }

    #[test]
    fn plain_names_are_not_secrets() {
        for name in [
            "PATH",
            "JAVA_HOME",
            "USERNAME",
            "TEMP",
            "GITHUB_REPO",
            "AWS_REGION",
            "STRIPE_ACCOUNT_ID",
        ] {
            assert!(!is_secret_name(name), "{name}");
        }
    }

    #[test]
    fn token_shaped_values() {
        for value in [
            "ghp_abcdefghijklmnopqrst",
            "gho_abcdefghijklmnopqrst",
            "sk-ant-api01-abcdefghijklmnopqrstuvwxyz01234",
            "sk-proj-abcdefghijklmnopqrstuvwxyz012345",
            "sk_live_abcdefghijklmnopqrstuvwx",
            "AKIAIOSFODNN7EXAMPLE",
            "ASIAIOSFODNN7EXAMPLE",
            "npm_abcdefghijklmnopqrstuvwxyz0123456789ab",
        ] {
            assert!(is_secret_value(value), "{value}");
        }
    }

    #[test]
    fn sendgrid_shaped_values() {
        // Built at run time: a literal in this shape trips GitHub's push
        // protection, which takes it for a real SendGrid key.
        let key =
            |id: usize, secret: usize| format!("SG.{}.{}", "a".repeat(id), "b".repeat(secret));
        assert!(is_secret_value(&key(22, 43)));
        assert!(!is_secret_value(&key(21, 43)));
        assert!(!is_secret_value(&key(22, 44)));
    }

    #[test]
    fn plain_and_short_values_are_not_secrets() {
        for value in [
            "ghp_abc",
            "short",
            r"C:\Program Files\Java",
            "localhost,127.0.0.1",
            "this is just a sentence with some words",
            // sk- legacy keys are exactly 48 characters after the prefix.
            "sk-abcdefghijklmnopqrstuvwxyz",
        ] {
            assert!(!is_secret_value(value), "{value}");
        }
    }

    #[test]
    fn shown_masks_only_secrets_unless_asked() {
        assert_eq!(shown("PATH", r"C:\bin", false), r"C:\bin");
        assert_eq!(shown("API_TOKEN", "abc", false), MASK);
        assert_eq!(shown("MY_VAR", "ghp_abcdefghijklmnopqrst", false), MASK);
        assert_eq!(shown("API_TOKEN", "abc", true), "abc");
        assert_eq!(shown("API_TOKEN", "", false), "");
    }
}
