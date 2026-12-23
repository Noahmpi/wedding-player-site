# Agent instructions

Make the smallest possible change that accomplishes the requested task. Preserve everything else. Do not refactor, redesign, reorganize or improve unrelated code.

- Keep each pull request focused on one task. Put unrelated cleanup or refactoring in a separate pull request.
- Avoid unnecessary dependency changes. Explain why each dependency or lockfile change is needed and have the AI reviewer verify it.
- Have the AI reviewer check deployment and security changes, including CI workflows, access controls and these safeguards.
- Exclude tests and documentation from change-size limits. Keep them relevant to the task.
- Run the existing regression tests and require them to pass before merging. Add focused coverage for behavior changes. Report missing, failed or skipped checks.
- Require a fresh AI review of the exact commit and target branch revision. Explain what changed, why, the checks run and the risks. No manual approval is required. Fix issues and retest before merging.
- Merge ready changes only when AI review and all applicable checks pass. Use the existing deployment process and verify the live result. Report missing proof, skipped deployments or failures.
