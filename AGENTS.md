# Agent instructions

Make the smallest possible change that accomplishes the requested task. Preserve everything else. Do not refactor, redesign, reorganize or improve unrelated code.

- Keep each pull request focused on one task. Put unrelated cleanup or refactoring in a separate pull request.
- Avoid unnecessary dependency changes. Explain any needed dependency or lockfile change and get explicit approval before merging.
- Get explicit approval before changing deployment or security rules, including CI workflows, access controls and these safeguards.
- Exclude tests and documentation from change-size limits. Keep them relevant to the task.
- Run the existing regression tests and require them to pass before merging. Add focused coverage for behavior changes. Report missing, failed or skipped checks.
