# Quality and release checks

Preserve existing URLs and test the published site on a touch phone and on desktop.

## Pull requests

Branch from the current default branch. Keep the change focused and add a regression test for a bug fix. Wait for Quality checks and the applicable project checks on the latest commit. Re-run them after resolving conflicts. Investigate failures and skipped jobs before merging.

Check workflow syntax, source files and a 77824-byte budget for page sources and metadata. Chromium loads a local copy at 390 and 1440 pixels, with external requests blocked. Check for blank pages, errors and horizontal scrolling. Verify a representative track starts, seeks and resumes before changing player behavior.

## Release and recovery

After publishing, open the deployed page in a new browser session. If it fails, revert the change through the same review process and verify the restored version.

Report the commit, the checks run and any steps that did not run in the pull request. Keep credentials, private fixtures and production data out of test logs and screenshots.

## Review requirements

- Demonstrate the changed behavior with a reproducible regression test. Check a normal result, a boundary and a failure. A bug fix should fail against the old code. Include the test path and command in the pull request.
- Run the project's applicable type, lint, unused code, duplication, test and production build checks. Investigate any missing tool or empty suite. Check the production artifact size independently of the source limit. Keep failures visible.
- Exercise affected screens at phone and desktop widths. Verify interaction, loading, empty and error states. Use local fixtures for external services. For data changes, verify access boundaries and forward migrations against a disposable database.
- The automated change review rejects newly focused or disabled tests, constant assertions, blanket suppressions and changes to published migrations. Keep existing coverage when refactoring. Record the release check and rollback procedure before merging.

Review focus for this project

Open an album and return to the library on phone and desktop.
