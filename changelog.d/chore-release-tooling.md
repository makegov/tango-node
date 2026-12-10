### Internal / Infra

- **A labeled merge releases.** Merging a PR labeled `version:patch`, `version:minor`, or `version:major` runs the new `version.yml` workflow: `scripts/bump-version.ts` bumps `package.json` and `package-lock.json` together and graduates `## [Unreleased]`, then the workflow tags `vX.Y.Z`, creates the GitHub Release, and dispatches `publish.yml` at the tag. `skip version` keeps a PR out of the tally, an unlabeled merge never releases, and `workflow_dispatch` cuts a release on demand.
- **Changelog entries are fragments.** A PR adds `changelog.d/<branch>.md` instead of editing `CHANGELOG.md`, every merge to `main` folds the fragments into `## [Unreleased]`, and the new changelog check fails a PR that changes source without one.
- **Docs dispatch holds no credential.** `docs-dispatch.yml` assumes an AWS role through GitHub OIDC and invokes the `sdk-docs-dispatch` Lambda, which sends the docs-site rebuild request; the workflow no longer needs a GitHub App key.
