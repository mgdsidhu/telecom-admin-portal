#!/usr/bin/env python3
"""Fail closed on dependency advisories or incomplete vulnerability scans."""

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
REPORTS = ROOT / "test-results" / "security"
OSV_URL = "https://api.osv.dev/v1"


def run(command, cwd=ROOT):
    return subprocess.run(command, cwd=cwd, capture_output=True, text=True, timeout=180)


def checked_json(command, cwd=ROOT):
    result = run(command, cwd)
    if result.returncode:
        raise RuntimeError(f"{command[0]} failed ({result.returncode}): {result.stderr[:1000]}")
    return json.loads(result.stdout)


def request_json(url, body=None):
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(
        url, data=data, headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def npm_findings(result):
    data = json.loads(result.stdout)
    if (
        not isinstance(data.get("advisories"), dict)
        or not isinstance(data.get("metadata", {}).get("vulnerabilities"), dict)
        or data.get("error")
        or data.get("muted")
    ):
        raise RuntimeError("npm audit returned an incomplete or suppressed report")
    findings = [
        {
            "package": advisory["module_name"],
            "id": advisory["github_advisory_id"],
            "cves": advisory.get("cves", []),
            "severity": advisory["severity"],
            "title": advisory["title"],
            "fixed": advisory["patched_versions"],
            "paths": advisory["findings"],
            "url": advisory["url"],
        }
        for advisory in data["advisories"].values()
    ]
    counts = data["metadata"]["vulnerabilities"]
    if any(
        not isinstance(counts.get(level), int) or counts[level] < 0
        for level in ("info", "low", "moderate", "high", "critical")
    ):
        raise RuntimeError("npm audit returned incomplete severity counts")
    if (any(counts.values()) and not findings) or (result.returncode and not findings):
        raise RuntimeError("npm audit failed without a complete advisory list")
    return findings


def scan_npm():
    result = run(["pnpm", "audit", "--json"])
    (REPORTS / "npm-audit.json").write_text(result.stdout)
    return {"findings": npm_findings(result)}


def python_inventory():
    python = ROOT / ".venv" / "bin" / "python"
    if not python.exists():
        raise RuntimeError("Python environment missing; run pnpm setup:python first")
    packages = checked_json([
        str(python), "-m", "pip", "--disable-pip-version-check", "list", "--format=json"
    ])
    if not packages or not any(p["name"].lower() == "pip" for p in packages):
        raise RuntimeError("Python inventory is empty or does not include pip")
    return [
        {"package": {"ecosystem": "PyPI", "name": p["name"]}, "version": p["version"]}
        for p in packages
    ]


def maven_inventory():
    result = run([
        "./gradlew", "--console=plain", "--init-script",
        str(ROOT / "scripts" / "cve-inventory.gradle"), "cveInventory"
    ], ROOT / "backend")
    if result.returncode:
        raise RuntimeError(f"Gradle inventory failed: {(result.stdout + result.stderr)[-2000:]}")
    packages = json.loads((REPORTS / "maven-inventory.json").read_text())
    if not packages:
        raise RuntimeError("Maven inventory is empty")
    return packages


def scan_osv(packages):
    matches = {}
    for offset in range(0, len(packages), 100):
        batch = packages[offset:offset + 100]
        response = request_json(OSV_URL + "/querybatch", {"queries": batch})
        results = response.get("results")
        if not isinstance(results, list) or len(results) != len(batch):
            raise RuntimeError("OSV returned an incomplete batch")
        for package, result in zip(batch, results):
            if not isinstance(result, dict) or result.get("error"):
                raise RuntimeError("OSV could not evaluate a dependency")
            vulnerabilities = result.get("vulns", [])
            if not isinstance(vulnerabilities, list):
                raise RuntimeError("OSV returned an invalid vulnerability list")
            for vulnerability in vulnerabilities:
                matches.setdefault(vulnerability["id"], []).append(package)
    findings = []
    for advisory_id, affected in sorted(matches.items()):
        advisory = request_json(OSV_URL + "/vulns/" + advisory_id)
        if advisory.get("id") != advisory_id:
            raise RuntimeError("OSV returned an invalid advisory")
        findings.append({
            "id": advisory_id,
            "cves": [alias for alias in advisory.get("aliases", []) if alias.startswith("CVE-")],
            "title": advisory.get("summary", advisory_id),
            "packages": affected,
            "url": "https://osv.dev/vulnerability/" + advisory_id,
        })
    return {"packages": packages, "findings": findings}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scope", nargs="?", default="all", choices=["all", "npm", "maven", "python"])
    scope = parser.parse_args(argv).scope
    if os.environ.get("FACTORY_AIRGAP_ENABLED", "").lower() in ("true", "1"):
        print("SKIPPED-AIRGAP: live CVE checks cannot establish a passing result")
        return 2
    REPORTS.mkdir(parents=True, exist_ok=True)
    scopes = ["npm", "maven", "python"] if scope == "all" else [scope]
    exit_code = 0
    for name in scopes:
        report = {"scope": name, "scanned_at": datetime.now(timezone.utc).isoformat()}
        try:
            if name == "npm":
                report.update(scan_npm())
            else:
                packages = maven_inventory() if name == "maven" else python_inventory()
                report.update(scan_osv(packages))
            report["status"] = "vulnerable" if report["findings"] else "passed"
            if report["findings"]:
                exit_code = max(exit_code, 1)
            print(f"{name}: {report['status']} ({len(report['findings'])} advisories)")
        except (OSError, ValueError, KeyError, TypeError, RuntimeError, subprocess.SubprocessError) as error:
            report.update(status="error", error=str(error))
            exit_code = 2
            print(f"{name}: ERROR: {error}")
        (REPORTS / f"{name}-cves.json").write_text(json.dumps(report, indent=2) + "\n")
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
