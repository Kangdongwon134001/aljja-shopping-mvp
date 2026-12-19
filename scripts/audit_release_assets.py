"""Measure the built PWA's declared resources. No network requests are made."""

import argparse
import gzip
import json
import re
from collections import defaultdict
from pathlib import Path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dist", type=Path, default=Path("dist"))
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    worker = (args.dist / "sw.js").read_text(encoding="utf-8")

    def declared(name):
        match = re.search(rf"^const {name} = (.+);$", worker, re.MULTILINE)
        if not match:
            raise ValueError(f"Missing {name} declaration")
        return json.loads(match.group(1))

    def measure(files):
        groups = defaultdict(lambda: {"files": 0, "bytes": 0, "gzip_bytes": 0})
        for name in files:
            path = args.dist / ("index.html" if name == "./" else name)
            data = path.read_bytes()
            suffix = path.suffix.lower() or "other"
            group = groups[suffix]
            group["files"] += 1
            group["bytes"] += len(data)
            group["gzip_bytes"] += len(gzip.compress(data, compresslevel=9, mtime=0))
        return {
            "urls": len(files),
            "bytes": sum(g["bytes"] for g in groups.values()),
            "gzip_bytes": sum(g["gzip_bytes"] for g in groups.values()),
            "by_extension": dict(sorted(groups.items())),
        }

    result = {
        "scope": "Declared service worker resources. ./ and index.html are separate URLs.",
        "gzip_method": "Each response independently compressed with Python gzip level 9. Actual hosting may differ.",
        "core": measure(declared("CORE")),
        "optional_offline": measure(declared("OFFLINE")),
    }
    output = json.dumps(result, ensure_ascii=False, indent=2)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(output + "\n", encoding="utf-8")
    print(output)


if __name__ == "__main__":
    main()
