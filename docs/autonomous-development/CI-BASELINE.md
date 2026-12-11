# Permanent CI baseline

This document defines the quality control plane that must exist on `develop`
before an autonomous Development Session may create a task branch.

The baseline is intentionally separate from the numbered task workload. A
repository-wide cleanup, dependency-topology repair, or CI bootstrap is not
charged to task `0001` or to any later recipe. A session that cannot prove this
baseline suspends task dispatch in `SESSION_RECOVERY_PENDING` before assigning
any task outcome, then retries safe verification/restoration until green or the
soft deadline.

## Current package topology

The baseline owns one repository-root npm workspace containing:

- `MercurionWebNg`;
- `MercurionWebNode`.

The root `package-lock.json` is the only lockfile for those two workspaces and
the only supported install entry point is the repository root. `SYS-001` later
adds `packages/rest-contracts` to this existing topology; it does not create or
migrate the workspace itself.

`MercurionData` and `MercurionLandingFactory` are not members of this root
workspace. Their manifests, lockfiles, and dependency trees are outside this
baseline and must not be deleted or regenerated while preparing it.

The supported baseline toolchain is:

```text
Node.js 26.15.0 LTS
npm 11.21.3
```

The root and member package manifests declare this toolchain. GitHub Actions
uses the same Node.js release.

## Canonical Actions baseline gates

The CI workflow uses one canonical root invocation:

```text
npm ci
npm run ci:check
```

Local autonomous sessions never execute either command. They use exact-SHA
Actions evidence plus focused validation that reuses the existing dependency
tree. Missing local dependencies stop the local attempt; they are not installed
by the coordinator or worker. GitHub Actions starts from an isolated checkout
and owns its clean-install process lifecycle.

The root aggregate runs non-mutating Angular and Nest lint, both explicit
typechecks, every Angular unit test, every Nest unit and E2E test, and both
builds. It begins by validating the autonomous runner contract and all 220
recipes, including every active dated session configuration. Focused local
checks reuse granular root-owned scripts, while the complete aggregate remains
Actions-only.

The baseline lint policy requires zero errors and keeps existing migration
debt visible as warnings. It does not silently auto-fix source. Tasks `0199`
and `0200` later ratchet Angular and Nest lint to zero findings.

## GitHub Actions contract

`.github/workflows/ci.yml` is a permanent exact-SHA integration control
plane. It runs on pushes to `develop` and `feature/**`, on pull requests targeting
`develop` or `master`, and on manual dispatch. Review-oriented `chore/**`
branches use the pull-request trigger only, avoiding a duplicate full matrix
for the same proposed change. Every
run exposes the stable aggregate check `Required gate`, but a classifier picks
the least expensive path that preserves the evidence invariant:

| Mode | Preconditions | Validation |
|---|---|---|
| `duplicate` | An older CI run already succeeded for the identical SHA. | Reuse that exact-tree evidence; do not start the platform matrix. |
| `metadata` | The comparison base is exact-SHA green and every changed file is an allowlisted task/report Markdown file. | Classifier self-test, autonomous validators, and `git diff --check` on Ubuntu. |
| `full` | Any source, test, manifest, lockfile, workflow, agent, protocol, configuration, unknown path, missing base, or ambiguity. | Clean `npm ci` and the complete gate independently on Ubuntu and Windows. |

Manual `workflow_dispatch` defaults to `full` and deliberately bypasses
duplicate reuse. This is the canonical way to certify the current exact
`develop` SHA before starting a new autonomous session. An optional `auto`
dispatch exists only to exercise the adaptive classifier.

The duplicate check considers only older workflow run IDs. A newer run may wait
for an older in-progress run of the same SHA for at most 900 seconds, which
avoids duplicate Windows/Linux work without allowing two runs to wait on one
another. If no older run succeeds, the newer run performs its own validation.

The metadata allowlist is intentionally narrow:

```text
docs/autonomous-development/task/(?!0000-)[0-9]{4}-[^/]+\.md
docs/autonomous-development/reports/[0-9]{4}-[0-9]{2}-[0-9]{2}-[^/]+\.md
```

The `0000-*` task/report templates are deliberately excluded. A metadata run is never accepted merely because filenames look harmless: its
exact comparison base must already have successful CI. Any GitHub API,
history, classification, or validation error fails closed. The workflow does
not use trigger-level `paths-ignore`, because that could omit the stable
required check for an exact SHA.

Allowlisted metadata must also be semantically inert for application gates.
In particular, `docs/autonomous-development/**` is not a source of REST route
consumer evidence even when an execution note quotes `/health`, `/api/`, or
another route. Product-facing architectural documentation remains eligible as
evidence outside that control-plane directory.

Superseded branch runs may be cancelled, but `develop` runs are never
cancelled. Repository permissions remain read-only apart from `actions: read`
needed to locate prior runs. The workflow never deploys, publishes, auto-fixes,
or accesses production credentials.

An autonomous implementation must still pass the exact final feature-SHA
`Required gate` before merge and the exact merge-SHA gate after integration.
Local Windows validation remains necessary but is not a substitute for the
clean Linux runner. Creating a local feature branch does not itself publish an
unchanged ref; the first remote feature ref is created only after a
task-specific commit exists.

When a task changes package topology or CI itself, it must preserve continuous
`develop` coverage, the full two-platform path, feature-branch validation,
and the stable aggregate gate. The task branch's exact remote CI result is
required before its workflow change can be integrated.

## Lockfile regeneration policy

Lockfiles are generated only by the pinned npm CLI from clean dependency
trees. They are never repaired through manual JSON edits and a missing native
platform package is not papered over by adding it as an unrelated direct
dependency.

For this baseline pull request, the root lockfile must be generated by a human
on the pull-request branch after the root and member manifests are present.
Use the explicit PowerShell procedure in the pull-request description. It
deletes the root, Angular, and Nest dependency trees; deletes the root, Angular,
and Nest lockfiles; runs one `npm install` from the repository root; and proves
the result with a second clean root `npm ci` plus `npm run ci:check`.

The resulting commit adds the root `package-lock.json` and removes the obsolete
`MercurionWebNg/package-lock.json` and `MercurionWebNode/package-lock.json`.

The Linux job is the authoritative portability check. In particular, the Nest
lockfile must materialize the Linux optional native package required by
`@css-inline/css-inline`; a Windows-only dependency tree is not mergeable.

## Session startup invariant

Before any `feature/<Source>` branch is created, the coordinator must prove:

1. local `develop` is clean and exactly equals `origin/develop`;
2. `.github/workflows/ci.yml` exists at that SHA;
3. the exact `develop` SHA has a fresh successful `full` CI run, both Windows
   and Ubuntu quality jobs, and a successful `Required gate`; metadata or
   duplicate mode alone is insufficient;
4. no local `npm ci` or `npm run ci:check` is invoked;
5. the existing dependency tree is usable for required focused checks, or the
   local attempt stops without installing dependencies;
6. no required capability or decision is missing.

Failure of this invariant is a session-level startup failure. It must not mark
the first pending recipe `BLOCKED` or `REVERTED`, create its feature branch, or
use that recipe to repair unrelated repository debt.
