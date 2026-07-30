use super::runtime_metadata::RuntimeProviderEnvMapping;

const GOOSE_OPENAI_ENV_ALIASES: &[(&str, &str)] = &[
    ("OPENAI_COMPAT_API_KEY", "GOOSE_PROVIDER__API_KEY"),
    ("OPENAI_COMPAT_API_KEY", "OPENAI_API_KEY"),
    ("OPENAI_COMPAT_BASE_URL", "GOOSE_PROVIDER__HOST"),
    ("OPENAI_COMPAT_BASE_URL", "OPENAI_HOST"),
    ("OPENAI_COMPAT_BASE_URL", "OPENAI_BASE_URL"),
];

pub(super) const GOOSE_PROVIDER_ENV_MAPPINGS: &[RuntimeProviderEnvMapping] = &[
    RuntimeProviderEnvMapping {
        provider_id: "openai",
        runtime_provider_id: "openai",
        provider_url_env_var: None,
        env_aliases: GOOSE_OPENAI_ENV_ALIASES,
    },
    RuntimeProviderEnvMapping {
        provider_id: "openai-compat",
        runtime_provider_id: "openai",
        provider_url_env_var: Some("OPENAI_COMPAT_BASE_URL"),
        env_aliases: GOOSE_OPENAI_ENV_ALIASES,
    },
];
