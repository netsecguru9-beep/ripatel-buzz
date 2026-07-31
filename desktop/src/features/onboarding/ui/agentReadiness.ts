import { requiredCredentialEnvKeys } from "@/features/agents/ui/agentConfigOptions";
import type {
  AcpRuntimeCatalogEntry,
  GlobalAgentConfig,
} from "@/shared/api/types";

export type AgentReadinessResult =
  | { ready: true; reason: "cli"; runtimeLabel: string }
  | { ready: true; reason: "buzz-agent" }
  | { ready: false };

const EXTERNALLY_CONFIGURED_RUNTIME_IDS = new Set([
  "claude",
  "codex",
  "openclaw",
]);

function hasUsableExternalAuth(runtime: AcpRuntimeCatalogEntry): boolean {
  return (
    runtime.authStatus.status === "logged_in" ||
    runtime.authStatus.status === "not_applicable" ||
    (EXTERNALLY_CONFIGURED_RUNTIME_IDS.has(runtime.id) &&
      runtime.authStatus.status === "unknown")
  );
}

/**
 * Determine whether the user has a working agent path configured.
 *
 * CLI path: the preferred externally configured runtime is available and ready.
 * Provider path: the preferred Buzz Agent or Goose runtime has provider and
 * model set, plus all required credential env vars for that provider.
 *
 * Returns enough info for the UI to say which path matched, or that neither did.
 */
export function resolveAgentReadiness(
  runtimes: readonly AcpRuntimeCatalogEntry[],
  globalConfig: GlobalAgentConfig,
  scope: "any" | "preferred" = "any",
): AgentReadinessResult {
  if (scope === "any") {
    for (const runtime of runtimes) {
      if (runtime.id === "buzz-agent") continue;
      if (
        runtime.availability === "available" &&
        hasUsableExternalAuth(runtime)
      ) {
        return { ready: true, reason: "cli", runtimeLabel: runtime.label };
      }
    }
  }

  const preferredRuntime =
    scope === "preferred"
      ? runtimes.find(
          (runtime) => runtime.id === globalConfig.preferred_runtime,
        )
      : runtimes.find((runtime) => runtime.id === "buzz-agent");
  if (preferredRuntime?.availability !== "available") {
    return { ready: false };
  }

  if (
    EXTERNALLY_CONFIGURED_RUNTIME_IDS.has(preferredRuntime.id) &&
    hasUsableExternalAuth(preferredRuntime)
  ) {
    return {
      ready: true,
      reason: "cli",
      runtimeLabel: preferredRuntime.label,
    };
  }

  if (preferredRuntime.id !== "buzz-agent" && preferredRuntime.id !== "goose") {
    return { ready: false };
  }

  const provider = globalConfig.provider?.trim() ?? "";
  const model = globalConfig.model?.trim() ?? "";
  if (provider.length > 0 && model.length > 0) {
    const required = requiredCredentialEnvKeys(preferredRuntime.id, provider);
    const allKeysPresent = required.every(
      (key) => (globalConfig.env_vars[key] ?? "").trim().length > 0,
    );
    if (allKeysPresent) {
      return { ready: true, reason: "buzz-agent" };
    }
  }

  return { ready: false };
}
