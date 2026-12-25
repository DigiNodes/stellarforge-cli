# Issue Lifecycle

## States

1. **Backlog** — idea/work identified but not contributor-ready.
2. **Ready** — scope, acceptance criteria, dependencies, tests, and security expectations are clear.
3. **Assigned / In Progress** — contributor is actively working.
4. **Review** — linked PR is under review.
5. **Blocked** — dependency or decision prevents progress.
6. **Done** — accepted implementation/documentation is merged and the issue can close.

## Contributor-Ready Criteria

A Ready issue must follow [the Next-Wave Issue Standard](./next-wave-issue-standard.md): evidence/current state, desired outcome, scope, out of scope, objective acceptance criteria, verification, dependencies/conflict control, risk/ownership, and definition of done.

## Assignment

Where contribution programs require assignment, contributors should not begin substantial work before assignment. Maintainers should avoid parallel assignments unless collaboration is intentional.

## Scope Changes

If implementation reveals materially larger work, discuss it before expanding the PR. Split new work into follow-up issues rather than silently broadening scope.

## Issue-template label mapping

Issue templates must use labels that exist in the repository:

- Bug reports use `bug`.
- Feature requests use `type: feature`.
- Documentation requests use `type: docs`.
- Research / architecture investigations use `type: maintenance`; the `[Research]` title prefix and required investigation deliverables preserve their distinct purpose.

Research classification is not implementation authorization. A research issue may produce evidence, alternatives, benchmarks, or ADR input, but implementation requires the relevant maintainer decision. Cross-repository contracts and governance decisions belong in `DigiNodes/StellarForge`; CLI-local implementation decisions remain in this repository.

Do not add a missing label name to an issue template unless that label has first been created in the repository's label taxonomy.
