# -*- coding: utf-8 -*-
"""文章を直したあと、数字とリンクの集合が元のコミットと同じかを確認する。

使い方（サイトのフォルダで）:
    python3 scripts/check_facts_unchanged.py
    python3 scripts/check_facts_unchanged.py --base HEAD

各ファイルについて、数字の塊と href/src の集合を比べる。
新しい文書（文章トーン規約とこのスクリプト自身）は対象外。
"""
import argparse
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKIP_PARTS = {".git", "dist", "node_modules"}
EXTS = {".html", ".py", ".js", ".xml", ".json", ".css", ".md"}
IGNORE = {
    "docs/文章トーン規約.md",
    "scripts/check_facts_unchanged.py",
}
NUM = re.compile(r"[0-9０-９]+(?:[,.，．][0-9０-９]+)*")
ATTR = re.compile(r"""(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')""", re.I)


def rel(path):
    return path.relative_to(ROOT).as_posix()


def tokens(text):
    nums = NUM.findall(text or "")
    links = []
    for match in ATTR.finditer(text or ""):
        url = match.group(1) if match.group(1) is not None else match.group(2)
        if url and not any(mark in url for mark in ("${", "+")):
            links.append(url.strip())
    return set(nums), set(links)


def git_text(base, path):
    try:
        out = subprocess.check_output(
            ["git", "show", f"{base}:{path}"],
            cwd=ROOT,
            stderr=subprocess.DEVNULL,
        )
    except subprocess.CalledProcessError:
        return None
    return out.decode("utf-8", "replace")


def tracked_files():
    out = subprocess.check_output(["git", "ls-files"], cwd=ROOT, text=True)
    files = []
    for line in out.splitlines():
        if line in IGNORE:
            continue
        path = ROOT / line
        if any(part in SKIP_PARTS for part in path.parts):
            continue
        if path.suffix.lower() not in EXTS:
            continue
        files.append(line)
    return files


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="HEAD")
    args = parser.parse_args()
    failed = []
    checked = 0
    for path in tracked_files():
        before = git_text(args.base, path)
        if before is None:
            continue
        after = (ROOT / path).read_text(encoding="utf-8", errors="replace")
        checked += 1
        b_nums, b_links = tokens(before)
        a_nums, a_links = tokens(after)
        if b_nums != a_nums or b_links != a_links:
            lost_n, got_n = sorted(b_nums - a_nums), sorted(a_nums - b_nums)
            lost_l, got_l = sorted(b_links - a_links), sorted(a_links - b_links)
            failed.append((path, lost_n[:8], got_n[:8], lost_l[:4], got_l[:4]))
    print(f"checked {checked} files")
    if not failed:
        print("facts unchanged: number sets and link sets match")
        return 0
    print(f"FAIL {len(failed)} files")
    for path, lost_n, got_n, lost_l, got_l in failed[:30]:
        print(path)
        if lost_n or got_n:
            print("  numbers lost", lost_n, "added", got_n)
        if lost_l or got_l:
            print("  links lost", lost_l, "added", got_l)
    return 1


if __name__ == "__main__":
    sys.exit(main())
