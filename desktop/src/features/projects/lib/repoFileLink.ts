import { normalizeProjectBranchName } from "./projectBranches";

const REPO_LINK_SCHEME = "buzz:";
const REPO_LINK_HOST = "repo";
const OWNER_PATTERN = /^[0-9a-fA-F]{64}$/;
const REPO_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;
const COMMIT_PATTERN = /^(?:[0-9a-fA-F]{40}|[0-9a-fA-F]{64})$/;
const MAX_REPOSITORY_PATH_LENGTH = 4096;

export type RepoFileLinkRefKind = "branch" | "commit";

export type RepoFileLinkInput = {
  ownerPubkey: string;
  repoId: string;
  ref: string;
  path: string;
};

export type ParsedRepoFileLink = {
  ownerPubkey: string;
  repoId: string;
  projectId: string;
  ref: string;
  refKind: RepoFileLinkRefKind;
  path: string;
};

export type RepoFileLinkParseResult =
  | { ok: true; value: ParsedRepoFileLink }
  | { ok: false; reason: string };

function normalizeRepoId(value: string): string | null {
  return REPO_ID_PATTERN.test(value) &&
    !value.startsWith(".") &&
    !value.includes("..")
    ? value
    : null;
}

export function parseRepoFileRef(
  value: string,
): { kind: RepoFileLinkRefKind; value: string } | null {
  const trimmed = value.trim();
  if (COMMIT_PATTERN.test(trimmed)) {
    return { kind: "commit", value: trimmed.toLowerCase() };
  }
  const branch = normalizeProjectBranchName(trimmed);
  return branch ? { kind: "branch", value: branch } : null;
}

function containsControlCharacter(value: string): boolean {
  return Array.from(value).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint <= 0x1f || codePoint === 0x7f;
  });
}

export function normalizeRepoFilePath(value: string): string | null {
  if (
    !value ||
    value.length > MAX_REPOSITORY_PATH_LENGTH ||
    value.startsWith("/") ||
    value.startsWith("\\") ||
    value.endsWith("/") ||
    value.includes("\\") ||
    containsControlCharacter(value)
  ) {
    return null;
  }
  const segments = value.split("/");
  if (
    segments.some((segment) => !segment || segment === "." || segment === "..")
  ) {
    return null;
  }
  return value;
}

function oneParam(parsed: URL, name: string): string | null {
  const values = parsed.searchParams.getAll(name);
  return values.length === 1 ? values[0] : null;
}

export function buildRepoFileLink(input: RepoFileLinkInput): string {
  const ownerPubkey = OWNER_PATTERN.test(input.ownerPubkey)
    ? input.ownerPubkey.toLowerCase()
    : null;
  const repoId = normalizeRepoId(input.repoId);
  const parsedRef = parseRepoFileRef(input.ref);
  const path = normalizeRepoFilePath(input.path);
  if (!ownerPubkey) throw new Error("buildRepoFileLink: invalid owner pubkey");
  if (!repoId) throw new Error("buildRepoFileLink: invalid repository id");
  if (!parsedRef) throw new Error("buildRepoFileLink: invalid repository ref");
  if (!path) throw new Error("buildRepoFileLink: invalid repository path");

  const params = new URLSearchParams({
    owner: ownerPubkey,
    repo: repoId,
    ref: parsedRef.value,
    path,
  });
  return `${REPO_LINK_SCHEME}//${REPO_LINK_HOST}?${params.toString()}`;
}

export function parseRepoFileLink(url: string): RepoFileLinkParseResult {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, reason: "invalid-url" };
  }
  if (parsed.protocol !== REPO_LINK_SCHEME) {
    return { ok: false, reason: "wrong-scheme" };
  }
  if (parsed.hostname !== REPO_LINK_HOST) {
    return { ok: false, reason: "wrong-host" };
  }

  const allowedParams = new Set(["owner", "repo", "ref", "path"]);
  if (
    parsed.username ||
    parsed.password ||
    parsed.port ||
    parsed.pathname ||
    parsed.hash ||
    [...parsed.searchParams.keys()].some((name) => !allowedParams.has(name))
  ) {
    return { ok: false, reason: "invalid-structure" };
  }

  const ownerRaw = oneParam(parsed, "owner");
  if (!ownerRaw) return { ok: false, reason: "missing-owner" };
  if (!OWNER_PATTERN.test(ownerRaw)) {
    return { ok: false, reason: "invalid-owner" };
  }
  const ownerPubkey = ownerRaw.toLowerCase();

  const repoRaw = oneParam(parsed, "repo");
  if (!repoRaw) return { ok: false, reason: "missing-repo" };
  const repoId = normalizeRepoId(repoRaw);
  if (!repoId) return { ok: false, reason: "invalid-repo" };

  const refRaw = oneParam(parsed, "ref");
  if (!refRaw) return { ok: false, reason: "missing-ref" };
  const parsedRef = parseRepoFileRef(refRaw);
  if (!parsedRef) return { ok: false, reason: "invalid-ref" };

  const pathRaw = oneParam(parsed, "path");
  if (!pathRaw) return { ok: false, reason: "missing-path" };
  const path = normalizeRepoFilePath(pathRaw);
  if (!path) return { ok: false, reason: "invalid-path" };

  return {
    ok: true,
    value: {
      ownerPubkey,
      repoId,
      projectId: `${ownerPubkey}:${repoId}`,
      ref: parsedRef.value,
      refKind: parsedRef.kind,
      path,
    },
  };
}

export function isRepoFileLink(href: string | null | undefined): boolean {
  if (!href) return false;
  return href === "buzz://repo" || href.startsWith("buzz://repo?");
}

export function repoFileLinkNavigation(link: ParsedRepoFileLink): {
  projectId: string;
  repoRef: string;
  repoPath: string;
} {
  return {
    projectId: link.projectId,
    repoRef: link.ref,
    repoPath: link.path,
  };
}
