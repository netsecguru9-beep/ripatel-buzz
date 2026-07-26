import assert from "node:assert/strict";
import test from "node:test";

import {
  buildRepoFileLink,
  isRepoFileLink,
  parseRepoFileLink,
  repoFileLinkNavigation,
} from "./repoFileLink.ts";

const OWNER = "A".repeat(64);
const COMMIT = "b".repeat(40);

function requireParsed(result) {
  assert.equal(result.ok, true, result.ok ? undefined : result.reason);
  return result.value;
}

test("buildRepoFileLink round-trips a branch and encoded repository path", () => {
  const href = buildRepoFileLink({
    ownerPubkey: OWNER,
    repoId: "buzz.desktop",
    ref: "feature/repo-links",
    path: "PLANS/Plan 1.md",
  });
  assert.equal(
    href,
    `buzz://repo?owner=${OWNER.toLowerCase()}&repo=buzz.desktop&ref=feature%2Frepo-links&path=PLANS%2FPlan+1.md`,
  );

  assert.deepEqual(requireParsed(parseRepoFileLink(href)), {
    ownerPubkey: OWNER.toLowerCase(),
    repoId: "buzz.desktop",
    projectId: `${OWNER.toLowerCase()}:buzz.desktop`,
    ref: "feature/repo-links",
    refKind: "branch",
    path: "PLANS/Plan 1.md",
  });
});

test("parseRepoFileLink classifies a full commit hash", () => {
  const parsed = requireParsed(
    parseRepoFileLink(
      `buzz://repo?owner=${OWNER}&repo=buzz&ref=${COMMIT}&path=README.md`,
    ),
  );
  assert.equal(parsed.ref, COMMIT);
  assert.equal(parsed.refKind, "commit");
});

test("repoFileLinkNavigation maps stable identity to project route search", () => {
  const parsed = requireParsed(
    parseRepoFileLink(
      `buzz://repo?owner=${OWNER}&repo=buzz&ref=main&path=GUIDES%2FRUNBOOK.md`,
    ),
  );
  assert.deepEqual(repoFileLinkNavigation(parsed), {
    projectId: `${OWNER.toLowerCase()}:buzz`,
    repoPath: "GUIDES/RUNBOOK.md",
    repoRef: "main",
  });
});

test("parseRepoFileLink rejects malformed identity and missing coordinates", () => {
  const cases = [
    ["https://example.com", "wrong-scheme"],
    [
      `buzz://message?owner=${OWNER}&repo=buzz&ref=main&path=README.md`,
      "wrong-host",
    ],
    ["buzz://repo?repo=buzz&ref=main&path=README.md", "missing-owner"],
    [
      `buzz://repo?owner=abc&repo=buzz&ref=main&path=README.md`,
      "invalid-owner",
    ],
    [`buzz://repo?owner=${OWNER}&ref=main&path=README.md`, "missing-repo"],
    [
      `buzz://repo?owner=${OWNER}&repo=.hidden&ref=main&path=README.md`,
      "invalid-repo",
    ],
    [
      `buzz://repo?owner=${OWNER}&repo=a..b&ref=main&path=README.md`,
      "invalid-repo",
    ],
    [
      `buzz://repo?owner=${OWNER}&repo=a/b&ref=main&path=README.md`,
      "invalid-repo",
    ],
    [`buzz://repo?owner=${OWNER}&repo=buzz&path=README.md`, "missing-ref"],
    [
      `buzz://repo?owner=${OWNER}&repo=buzz&ref=feature%2F..%2Fmain&path=README.md`,
      "invalid-ref",
    ],
    [
      `buzz://repo?owner=${OWNER}&repo=buzz&ref=bad+ref&path=README.md`,
      "invalid-ref",
    ],
    [`buzz://repo?owner=${OWNER}&repo=buzz&ref=main`, "missing-path"],
  ];

  for (const [href, reason] of cases) {
    const result = parseRepoFileLink(href);
    assert.equal(result.ok, false, href);
    assert.equal(result.ok === false && result.reason, reason, href);
  }
});

test("parseRepoFileLink rejects credentials, ports, pathnames, fragments, and unknown parameters", () => {
  const base = `owner=${OWNER}&repo=buzz&ref=main&path=README.md`;
  const cases = [
    `buzz://user@repo?${base}`,
    `buzz://repo:99?${base}`,
    `buzz://repo/open?${base}`,
    `buzz://repo?${base}#fragment`,
    `buzz://repo?${base}&extra=value`,
  ];
  for (const href of cases) {
    const result = parseRepoFileLink(href);
    assert.equal(result.ok, false, href);
    assert.equal(
      result.ok === false && result.reason,
      "invalid-structure",
      href,
    );
  }
});

test("parseRepoFileLink rejects absolute, traversal, ambiguous, and control paths", () => {
  for (const path of [
    "/etc/passwd",
    "../README.md",
    "docs/../README.md",
    "docs//README.md",
    "docs/./README.md",
    "docs\\README.md",
    "docs/README.md/",
    `docs/${String.fromCharCode(0)}README.md`,
  ]) {
    const href = buildUnsafe(path);
    const result = parseRepoFileLink(href);
    assert.equal(result.ok, false, path);
    assert.equal(result.ok === false && result.reason, "invalid-path", path);
  }
});

function buildUnsafe(path) {
  const params = new URLSearchParams({
    owner: OWNER,
    repo: "buzz",
    ref: "main",
    path,
  });
  return `buzz://repo?${params.toString()}`;
}

test("isRepoFileLink recognizes the namespace before full validation", () => {
  assert.equal(isRepoFileLink(`buzz://repo?owner=${OWNER}`), true);
  assert.equal(isRepoFileLink("buzz://repo"), true);
  assert.equal(isRepoFileLink("buzz://message?channel=x&id=y"), false);
  assert.equal(isRepoFileLink("https://example.com"), false);
  assert.equal(isRepoFileLink(undefined), false);
});
