import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

SPEC = importlib.util.spec_from_file_location("check_cves", Path(__file__).with_name("check-cves.py"))
scanner = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(scanner)


class CveScannerTest(unittest.TestCase):
    def npm_result(self, advisories=None, counts=None, code=0):
        levels = dict.fromkeys(("info", "low", "moderate", "high", "critical"), 0)
        levels.update(counts or {})
        return subprocess.CompletedProcess([], code, json.dumps({
            "advisories": advisories or {},
            "metadata": {"vulnerabilities": levels},
        }), "")

    def test_npm_clean_report_passes(self):
        self.assertEqual(scanner.npm_findings(self.npm_result()), [])

    def test_npm_advisories_are_not_suppressed(self):
        advisory = {
            "module_name": "example", "github_advisory_id": "GHSA-example",
            "cves": ["CVE-2026-1234"], "severity": "high", "title": "Example issue",
            "patched_versions": ">=2", "findings": [], "url": "https://example.com",
        }
        findings = scanner.npm_findings(self.npm_result({"1": advisory}, {"high": 1}, 1))
        self.assertEqual(findings[0]["cves"], ["CVE-2026-1234"])

    def test_npm_network_errors_and_missing_advisories_fail(self):
        for result in [
            subprocess.CompletedProcess([], 1, '{"error":"network"}', ""),
            self.npm_result(counts={"high": 1}),
            self.npm_result(code=1),
            subprocess.CompletedProcess([], 0, "not json", ""),
        ]:
            with self.subTest(result=result), self.assertRaises((ValueError, RuntimeError)):
                scanner.npm_findings(result)

    def test_muted_npm_findings_fail(self):
        data = json.loads(self.npm_result().stdout)
        data["muted"] = ["GHSA-example"]
        with self.assertRaises(RuntimeError):
            scanner.npm_findings(subprocess.CompletedProcess([], 0, json.dumps(data), ""))

    def test_npm_missing_severity_counts_fail(self):
        data = json.loads(self.npm_result().stdout)
        data["metadata"]["vulnerabilities"] = {}
        with self.assertRaises(RuntimeError):
            scanner.npm_findings(subprocess.CompletedProcess([], 0, json.dumps(data), ""))

    def test_osv_batches_and_preserves_all_packages(self):
        packages = [{"package": {"ecosystem": "Maven", "name": f"g:a{i}"}, "version": "1"} for i in range(101)]
        with patch.object(scanner, "request_json", side_effect=[
            {"results": [{} for _ in range(100)]}, {"results": [{}]}
        ]) as request:
            result = scanner.scan_osv(packages)
        self.assertEqual(result["packages"], packages)
        self.assertEqual(result["findings"], [])
        self.assertEqual(len(request.call_args_list[0].args[1]["queries"]), 100)
        self.assertEqual(len(request.call_args_list[1].args[1]["queries"]), 1)

    def test_osv_details_include_cve_and_affected_package(self):
        package = {"package": {"ecosystem": "PyPI", "name": "pip"}, "version": "24.0"}
        with patch.object(scanner, "request_json", side_effect=[
            {"results": [{"vulns": [{"id": "GHSA-example"}]}]},
            {"id": "GHSA-example", "aliases": ["CVE-2026-1234"], "summary": "Issue"},
        ]):
            finding = scanner.scan_osv([package])["findings"][0]
        self.assertEqual(finding["packages"], [package])
        self.assertEqual(finding["cves"], ["CVE-2026-1234"])

    def test_osv_incomplete_or_failed_batches_fail(self):
        for response in [{"results": []}, {"results": [{"error": "unknown"}]}, {"results": [{"vulns": {}}]}, {}]:
            with self.subTest(response=response), patch.object(scanner, "request_json", return_value=response):
                with self.assertRaises(RuntimeError):
                    scanner.scan_osv([{"package": {"name": "example"}, "version": "1"}])

    def test_main_records_network_failure_and_returns_nonzero(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(scanner, "REPORTS", Path(directory)):
            with patch.dict("os.environ", {"FACTORY_AIRGAP_ENABLED": "false"}):
                with patch.object(scanner, "scan_npm", side_effect=OSError("offline")):
                    self.assertEqual(scanner.main(["npm"]), 2)
            report = json.loads((Path(directory) / "npm-cves.json").read_text())
            self.assertEqual(report["status"], "error")

    def test_main_returns_nonzero_for_advisories(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(scanner, "REPORTS", Path(directory)):
            with patch.dict("os.environ", {"FACTORY_AIRGAP_ENABLED": "false"}):
                with patch.object(scanner, "scan_npm", return_value={"findings": [{"id": "GHSA-example"}]}):
                    self.assertEqual(scanner.main(["npm"]), 1)

    def test_airgap_never_queries_network(self):
        with patch.dict("os.environ", {"FACTORY_AIRGAP_ENABLED": "true"}):
            with patch.object(scanner, "scan_npm") as scan:
                self.assertEqual(scanner.main(["npm"]), 2)
                scan.assert_not_called()


if __name__ == "__main__":
    unittest.main()
