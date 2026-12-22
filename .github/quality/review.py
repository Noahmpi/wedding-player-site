"""Review only new violations. Run with a trusted base commit as the argument."""
import re
import subprocess
import sys
from pathlib import PurePosixPath

TEST = re.compile(r"(^|/)(tests?|e2e|__tests__)/|[._-](spec|test)\.|(^|/)test_|Tests?\.(kt|java|swift|cs)$", re.I)
CODE = re.compile(r"\.(?:[mc]?[jt]sx?|py|cs|kt|swift|java|vue|svelte)$")
PLACEHOLDER = re.compile(
    r"""^\s*(?:expect\(\s*(true|false|null|\d+)\s*\)\.to(?:Be|Equal)\(\s*\1\s*\)"""
    r"""|assert\s+True\s*$|assert(?:True|\.ok)?\(\s*(?:True|true)\s*\)"""
    r"""|(?:test|it|describe)\.(?:only|skip|todo|fixme)\s*\(|@pytest\.mark\.skip\b)"""
)
SUPPRESSION = re.compile(r"^\s*(?://\s*@ts-(?:nocheck|ignore)\b|(?:/\*|//)\s*eslint-disable(?:\s*\*/)?\s*$|#\s*noqa\s*$)")
MIGRATION = re.compile(r"(?:^|/)(?:migrations/.*\.sql|alembic/versions/.*\.py)$")


def git(*args):
    return subprocess.check_output(["git", *args]).decode("utf-8", "surrogateescape")


def review(ref):
    base = git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").strip()
    names = git("diff", "--no-renames", "--name-only", "-z", base, "HEAD").split("\0")
    issues = []
    for name in filter(None, names):
        path = PurePosixPath(name)
        if MIGRATION.search(name) and git("ls-tree", base, "--", name):
            issues.append(f"{name} - preserve published migrations and add a forward change")
        if not CODE.search(name) or set(path.parts) & {"vendor", "node_modules", "dist", "build"}:
            continue
        diff = git("diff", "--no-renames", "--no-ext-diff", "--unified=0", base, "HEAD", "--", name)
        for line in diff.splitlines():
            if not line.startswith("+") or line.startswith("+++ "):
                continue
            if TEST.search(name) and PLACEHOLDER.search(line[1:]):
                issues.append(f"{name} - replace skipped, focused or constant tests with a real assertion")
            if SUPPRESSION.search(line[1:]):
                issues.append(f"{name} - fix the error or explain a narrowly scoped exception")
    if issues:
        raise SystemExit("\n".join(sorted(set(issues))))
    print("Checked new test assertions, blanket suppressions and migration history.")


if __name__ == "__main__":
    review(sys.argv[1])
