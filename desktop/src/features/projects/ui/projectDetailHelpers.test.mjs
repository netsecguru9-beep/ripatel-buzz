import assert from "node:assert/strict";
import test from "node:test";

import { effectiveProjectRepoSource } from "./projectDetailHelpers.ts";

test("repository deep links synchronously force the remote snapshot", () => {
  assert.equal(effectiveProjectRepoSource("local", "README.md"), "remote");
  assert.equal(effectiveProjectRepoSource("remote", "README.md"), "remote");
});

test("ordinary project routes preserve the selected repository source", () => {
  assert.equal(effectiveProjectRepoSource("local", undefined), "local");
  assert.equal(effectiveProjectRepoSource("remote", undefined), "remote");
});
