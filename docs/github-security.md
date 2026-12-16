# GitHub security setup

The repository is public. CI runs the `Dependency CVEs`, `Secret Scan`, `Frontend`, `Backend`, and `E2E Tests`
checks, but the current GitHub CLI integration cannot read or change all repository security
settings. Do not treat an unavailable API response as evidence that a GitHub feature requires
a paid plan.

## Branch protection

The rulesets API shows an existing `FactoryRule` ruleset (ID `28957009`) with enforcement
disabled. In **Settings > Rules > Rulesets**, review and enable or update that ruleset for the
default branch:

- Require a pull request with one approving review and resolved conversations.
- Require the `Frontend`, `Backend`, `E2E Tests`, `Secret Scan`, and `Dependency CVEs` status checks.
- Require branches to be up to date before merging.
- Block force pushes and deletion; allow no routine direct-push bypass.

The rulesets API is readable, but the branch-protection API returns 403 `Resource not
accessible by integration` with the current token. The owner needs to review the settings in
GitHub or use an authorized credential. No conclusion about plan restrictions can be drawn
from that API response.

## CodeQL

Use **Settings > Security > Code security > Code scanning > Set up > Default** to inspect
CodeQL status. If it is not enabled, configure Java/Kotlin and JavaScript/TypeScript, use the
extended query suite, and scan pull requests and the default branch. Verify both languages
finish successfully and show results in the Security tab before calling scanning enabled.

The CodeQL default-setup API returns 403 `Resource not accessible by integration` with the
current token, so the setting could not be verified or changed through the API. Check it in
GitHub as the repository owner.

CI already runs TruffleHog for secrets and SpotBugs/find-sec-bugs for Java security analysis.
These checks do not replace CodeQL or branch protection.

## Dependency CVE checks

Run `pnpm setup:python`, then `pnpm test:security` and `pnpm check:cves` with
Java 21 on `PATH` or in `JAVA_HOME`. Individual scopes are available as
`pnpm check:cves:npm`, `pnpm check:cves:maven`, and `pnpm check:cves:python`.

- npm uses `pnpm audit --json`, including development dependencies.
- Maven resolves actual runtime and test artifacts through a Gradle init script,
  rather than guessing versions from the Spring Boot dependency declarations.
- Python scans installed packages, including pip. Setup pins pip 26.2 and verifies
  its wheel hash before installation, then verifies the application requirement hashes.
- Maven/Python package names and versions are sent to the public OSV API. Source
  code, environment variables, and application data are not sent.

Every advisory fails the check, including advisories without a CVE alias. Network
errors, incomplete responses, missing environments and suppressed npm reports fail
closed. With `FACTORY_AIRGAP_ENABLED=true`, live checks are skipped with a failing
exit code, not reported as clean. No advisory exceptions are configured.

Reports and dependency inventories are retained under `test-results/security/`,
and CI uploads them even when a scan fails. OSV aliases may duplicate the same CVE
across advisory databases; the report retains advisory IDs rather than hiding them.
The scan does not cover OS/container packages, the JDK or Node binary, Gradle
plugins, or bundled third-party code that lacks its own dependency metadata.

Security fixes intentionally stay within the existing npm major-version lines.
`cross-spawn` 7.1.1 addresses all three Windows injection advisories; 7.1.0 alone
does not. The semver override only updates vulnerable 6.x versions to 6.3.2, leaving
7.x consumers on their existing major version. Vitest and its coverage provider
are pinned together at 4.1.12.
