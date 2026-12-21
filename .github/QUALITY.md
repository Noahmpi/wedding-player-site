# Quality and release checks

Preserve existing URLs and test the published site on a touch phone and on desktop.

## Pull requests

Branch from the current default branch. Keep the change focused and add a regression test for a bug fix. Wait for Quality checks and the applicable project checks on the latest commit. Re-run them after resolving conflicts. Investigate failures and skipped jobs before merging.

Check workflow syntax, source files and a 77824-byte budget for page sources and metadata. Chromium loads a local copy at 390 and 1440 pixels, with external requests blocked. Check for blank pages, errors and horizontal scrolling. Verify a representative track starts, seeks and resumes before changing player behavior.

## Release and recovery

After publishing, open the deployed page in a new browser session. If it fails, revert the change through the same review process and verify the restored version.

Report the commit, the checks run and any steps that did not run in the pull request. Keep credentials, private fixtures and production data out of test logs and screenshots.
