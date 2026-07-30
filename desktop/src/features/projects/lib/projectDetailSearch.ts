import { normalizeRepoFilePath, parseRepoFileRef } from "./repoFileLink";

export type ProjectDetailSearch = {
  commitHash: string | undefined;
  pullRequestId: string | undefined;
  issueId: string | undefined;
  repoRef: string | undefined;
  repoPath: string | undefined;
};

export function validateProjectDetailSearch(
  search: Record<string, unknown>,
): ProjectDetailSearch {
  const commitHash =
    typeof search.commitHash === "string" ? search.commitHash : undefined;
  const pullRequestId =
    typeof search.pullRequestId === "string" ? search.pullRequestId : undefined;
  const issueId =
    typeof search.issueId === "string" ? search.issueId : undefined;
  const parsedRef =
    typeof search.repoRef === "string"
      ? parseRepoFileRef(search.repoRef)
      : null;
  const repoPath =
    typeof search.repoPath === "string"
      ? normalizeRepoFilePath(search.repoPath)
      : null;
  const hasRepositoryTarget = Boolean(parsedRef && repoPath);

  return {
    commitHash,
    pullRequestId,
    issueId,
    repoRef: hasRepositoryTarget ? parsedRef?.value : undefined,
    repoPath: hasRepositoryTarget ? (repoPath ?? undefined) : undefined,
  };
}
