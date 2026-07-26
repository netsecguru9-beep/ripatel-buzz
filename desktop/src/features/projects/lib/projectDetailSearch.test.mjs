import assert from "node:assert/strict";
import test from "node:test";

import { validateProjectDetailSearch } from "./projectDetailSearch.ts";

const COMMIT = "a".repeat(40);

test("validates existing work-item search and repository target atomically", () => {
  assert.deepEqual(
    validateProjectDetailSearch({
      commitHash: "commit",
      pullRequestId: "pr",
      issueId: "issue",
      repoRef: COMMIT,
      repoPath: "src/main.ts",
    }),
    {
      commitHash: "commit",
      pullRequestId: "pr",
      issueId: "issue",
      repoRef: COMMIT,
      repoPath: "src/main.ts",
    },
  );
});

test("drops incomplete or unsafe repository target search", () => {
  assert.deepEqual(validateProjectDetailSearch({ repoRef: "main" }), {
    commitHash: undefined,
    pullRequestId: undefined,
    issueId: undefined,
    repoRef: undefined,
    repoPath: undefined,
  });
  assert.deepEqual(
    validateProjectDetailSearch({ repoRef: "main", repoPath: "../secret" }),
    {
      commitHash: undefined,
      pullRequestId: undefined,
      issueId: undefined,
      repoRef: undefined,
      repoPath: undefined,
    },
  );
});
