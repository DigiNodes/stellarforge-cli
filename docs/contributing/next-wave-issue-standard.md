# Next-Wave Issue Standard

**Applies to:** the current 125-issue StellarForge CLI contributor Wave. The 2026-12-25 inventory audit established the next planned issue range as **SW-423–SW-547**. Recheck the live issue inventory immediately before creation; do not recycle a historical ID or backfill SW-277.

## 1. Counting and point-allocation rule

The current Wave target is **exactly 125 distinct, contributor-ready GitHub issues**. Each selected issue carries **exactly 200 Drips points**, for a planned total of **25,000 points**.

Count only issue records that pass the evidence, scope, duplicate, independence, ownership, dependency, and acceptance-criteria review and are explicitly selected for this Wave. The batch is not ready until all 125 pass. If a candidate fails review, replace it with a genuinely new, independently scoped issue before activation.

The 2026-12-25 audit found 421 existing regular SW issue records, SW-001–SW-422 with SW-277 intentionally unassigned; all 421 are closed. The earlier SW-221–SW-322 (101 issues) and SW-323–SW-422 (100 issues) batches are fully closed and must not be counted or reopened for this Wave. The 12 MAINT-SW records are maintainer-only; eight are open and none count toward the contributor target. The current batch therefore uses 125 new identifiers, SW-423–SW-547, subject to a final duplicate check immediately before creation.

Exclude:
- every existing regular SW issue SW-001–SW-422, whether open, closed, reopened, completed, or not planned (SW-277 remains intentionally unassigned);
- all issues that existed before the new-wave batch and do not carry a new SW identifier;
- maintainer-only repository administration, release administration, incident response, and private security work;
- pull requests, discussions, comments, and duplicate/split issues that do not represent independent work.

Do not reopen, rename, relabel, or recycle a previous-wave issue to count it again. A genuinely new follow-up may be created only when it has a distinct outcome and acceptance criteria and links to the historical issue for context.

## 2. Issue classes

Each new issue must be assigned exactly one primary class:

- **Implementation:** a bounded change to supported v1 behavior or an explicitly approved post-v1 capability after its architecture decision.
- **Test / quality:** a missing regression test, platform case, compatibility check, benchmark, or conformance suite tied to an identified behavior.
- **Documentation / developer experience:** a specific documentation or onboarding defect tied to implemented behavior.
- **Research / ADR:** a bounded investigation with a reviewable deliverable; it must not authorize implementation by implication.

Post-v1 capabilities remain discovery-only until an ADR and explicit maintainer approval authorize implementation. Do not turn roadmap candidates into implementation issues merely to reach the issue target.

## 3. Required issue body

Every contributor-facing issue must use this structure:

### Evidence and current state
- Identify the affected command, module, template, workflow, or documentation section.
- Link the current source file, test, workflow run, or reproducible observation.
- State what is already implemented and why the proposed work is still needed.
- Reference related closed or open issues without counting them again.

### Desired outcome
Describe the user-visible or maintainer-verifiable result in one or two sentences.

### Scope
List the exact behavior, files/surfaces, and deliverables included. Keep one independently assignable outcome per issue.

### Out of scope
Name adjacent work that must not be included. State explicitly when architecture, dependencies, release settings, credentials, or protected paths must not change.

### Acceptance criteria
Use objective, individually verifiable checkboxes. Avoid vague criteria such as “improve”, “harden”, or “make robust” without measurable behavior.

### Verification
Name the relevant unit/integration/platform tests, documentation checks, benchmark, or manual evidence required. Do not prescribe a command that does not exist in the repository.

### Dependencies and conflict control
List issue dependencies by SW ID. Identify protected files, likely overlapping paths, and whether work must be serialized. If there are no dependencies, say so.

### Risk and ownership
Declare whether the task touches filesystem, subprocess, network, credentials, deployment, supply chain, release, or other security-sensitive boundaries. Identify maintainer-only review requirements.

### Definition of Done
Require acceptance criteria, tests, docs where relevant, clean CI, no unresolved review comments, and scope compliance.

## 4. Evidence and duplicate review

Before creating an issue:

1. Search all previous-wave issues, including closed issues.
2. Search current open issues and pull requests.
3. Compare the proposed outcome with current `main`, not just the README or roadmap.
4. Inspect relevant source and tests.
5. Record the concrete gap and why existing tests/issues do not already cover it.
6. Split tasks only when each part has an independent deliverable and can be reviewed separately.

A title change, different point value, or different wording does not make duplicate work new.

## 5. Readiness and metadata

- New issues begin as `intake: queued` unless the maintainer explicitly places them in the bounded ready pool.
- A blocked issue must identify the dependency that blocks it.
- Use the existing type, area, priority, difficulty, and workstream labels where applicable.
- Every selected issue must be allocated exactly 200 points; the difficulty label describes actual task complexity and is independent of the fixed point value.
- Do not apply the `Stellar Wave` label or point labels until activation and point allocation are explicitly authorized.
- Do not assign contributors or imply Drips acceptance from GitHub issue creation alone.
- Maintainer-only issues do not count toward the 125-issue contributor target.

## 6. Architecture and release boundaries

The v1 stabilization contract remains authoritative:

- keep every issue within the active CLI repository's responsibility: command parsing, scaffolding, controlled templates, diagnostics, local dev/test orchestration, Testnet deployment, CLI configuration/output, tests, docs, and CLI release engineering;
- do not create CLI issues for the planned SDK, workflows, indexer, security, or examples repositories; the governance repository currently marks those repositories as Planned, not Active;
- preserve the documented v1 command surface and template boundaries;
- treat changes to protected/core paths in `wave-architecture.md` as maintainer-review work, not ordinary contributor tasks;
- note that `stellarforge validate` is registered and README-listed but is absent from the architecture freeze's v1 command surface and the v1 readiness gate; do not create contributor issues changing its public contract until maintainers reconcile that scope;
- ADR-0004, ADR-0006, and ADR-0018 remain Proposed; proposed decisions are not implementation authorization;
- prioritize correctness, security, compatibility, documentation, measured performance, and release readiness;
- do not introduce Mainnet deployment, hosted services, remote registries, plugin systems, AI scaffolding, migration engines, or other post-v1 implementation without an approved ADR;
- research issues may evaluate post-v1 candidates but must define alternatives, constraints, security implications, maintenance costs, and a decision-ready deliverable;
- maintainer issue #528 remains open: the current bug template requests missing `type: bug`, and the research template requests missing `type: research`; `type: feature` does exist, and the current research template does not request `workstream: architecture`. The issue's older evidence is therefore partly stale. Refresh and resolve the taxonomy before relying on template labels for intake or activation;
- do not modify repository settings, branch protection, release credentials, or publication gates from a contributor issue.

## 7. Batch acceptance gate

The next-wave batch is ready for activation only when:

- exactly 125 contributor-facing issues have unique, non-recycled SW IDs and independent outcomes;
- every selected issue is allocated exactly 200 points (25,000 points total);
- every issue passes the evidence and duplicate review;
- acceptance criteria and verification requirements are reviewable;
- dependencies and protected-surface conflicts are declared;
- the contributor-ready pool is sequenced and bounded;
- maintainer-only tasks are separated from the contributor count;
- the current CI baseline and required repository controls are trustworthy;
- the live Drips repository and organization budgets support the 25,000-point allocation;
- activation and Drips points remain disabled until explicit maintainer authorization.
