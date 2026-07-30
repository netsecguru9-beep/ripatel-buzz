import assert from "node:assert/strict";
import test, { mock } from "node:test";

import { relayClient } from "@/shared/api/relayClient";
import { fetchProjectsWorkItems } from "./projectWorkItems.ts";

const OWNER = "a".repeat(64);
const AUTHOR = "b".repeat(64);
const ASSIGNEE = "c".repeat(64);
const ISSUE_ID = "e".repeat(64);
const REPO_ADDRESS = `30617:${OWNER}:demo`;

const project = {
  id: `${OWNER}:demo`,
  repoAddress: REPO_ADDRESS,
};

const issueEvent = {
  id: ISSUE_ID,
  kind: 1621,
  pubkey: AUTHOR,
  created_at: 100,
  content: "Investigate the failure",
  tags: [
    ["a", REPO_ADDRESS],
    ["subject", "Investigate the failure"],
  ],
};

const assignmentEvent = {
  id: "f".repeat(64),
  kind: 32001,
  pubkey: OWNER,
  created_at: 200,
  content: "",
  tags: [
    ["d", ISSUE_ID],
    ["e", ISSUE_ID, "", "root"],
    ["p", ASSIGNEE, "", "assignee"],
    ["a", REPO_ADDRESS],
  ],
};

test("aggregate work-item queries fetch and project issue assignments", async () => {
  const filters = [];
  mock.method(relayClient, "fetchEvents", async (filter) => {
    filters.push(filter);
    if (filter.kinds.includes(1621)) return [issueEvent];
    if (filter.kinds.includes(32001)) return [assignmentEvent];
    return [];
  });

  try {
    const result = await fetchProjectsWorkItems([project]);

    assert.equal(result.issues.items.length, 1);
    assert.equal(result.issues.items[0].issue.assignee, ASSIGNEE);
    assert.equal(result.issues.items[0].issue.assignedBy, OWNER);
    assert.deepEqual(result.issues.failedSections, []);
    assert.ok(
      filters.some(
        (filter) =>
          filter.kinds.length === 1 &&
          filter.kinds[0] === 32001 &&
          filter["#a"]?.[0] === REPO_ADDRESS,
      ),
      "aggregate query must request repo-scoped assignment events",
    );
  } finally {
    mock.reset();
  }
});

test("assignment query failure preserves issues and reports partial data", async () => {
  mock.method(relayClient, "fetchEvents", async (filter) => {
    if (filter.kinds.includes(1621)) return [issueEvent];
    if (filter.kinds.includes(32001)) {
      throw new Error("assignment query unavailable");
    }
    return [];
  });

  try {
    const result = await fetchProjectsWorkItems([project]);

    assert.equal(result.issues.items.length, 1);
    assert.equal(result.issues.items[0].issue.assignee, null);
    assert.deepEqual(result.issues.failedSections, ["assignees"]);
    assert.deepEqual(result.pullRequests.failedSections, []);
  } finally {
    mock.reset();
  }
});
