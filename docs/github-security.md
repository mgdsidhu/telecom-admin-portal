# GitHub security setup

The repository is public. CI runs the `Secret Scan`, `Frontend`, `Backend`, and `E2E Tests`
checks, but the current GitHub CLI integration cannot read or change all repository security
settings. Do not treat an unavailable API response as evidence that a GitHub feature requires
a paid plan.

## Branch protection

The rulesets API shows an existing `FactoryRule` ruleset (ID `28957009`) with enforcement
disabled. In **Settings > Rules > Rulesets**, review and enable or update that ruleset for the
default branch:

- Require a pull request with one approving review and resolved conversations.
- Require the `Frontend`, `Backend`, `E2E Tests`, and `Secret Scan` status checks.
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
