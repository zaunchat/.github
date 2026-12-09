# Shared release actions

Every product in zaunchat releases the same way:

- **Dev release**: each push to `main` that passes CI publishes a prerelease,
  `<prefix><next patch>-dev.<run number>` (for example `v0.8.1-dev.42`). The version is
  written into the manifests for the build only and never committed. The last 10 dev
  releases of a product are kept.
- **Stable release**: run the product's release workflow by hand (Actions → the workflow →
  Run workflow) and pick `patch`, `minor` or `major`, or type a version. Only the maintainer
  (`github.actor` checked in each workflow) can start one. CI bumps the manifests and
  `Cargo.lock`, commits `release: <product> <version>` to `main`, tags it, builds, and
  publishes. `dry-run` stops before anything is pushed and shows the version and notes.

## `release-version`

The version a release gets from the product's tags and manifest, and with `apply: true` the
manifests and `Cargo.lock` set to it.

```yaml
- uses: zaunchat/.github/actions/release-version@master
  id: v
  with:
    mode: stable            # or dev
    tag-prefix: zaun-v
    files: |
      zaun/Cargo.toml
      zaun/package.json
    bump: ${{ inputs.bump }}
    version: ${{ inputs.version }}
    apply: "true"
```

A stable version is the latest stable tag bumped, but never below a manifest version set
higher by hand and not released yet. A dev version is the next patch (or that manifest
version) plus `-dev.<run number>`.

## `release-notes`

Notes written by Cloudflare Workers AI from the commits since the last stable release and
the lines added to any `CHANGELOG.md`, grouped as Breaking changes, Security, Added, Changed
and Fixed. If no model answers (or there are no credentials), the notes are a plain list of
the commits grouped by their Conventional Commit type, so a release never fails on them.

```yaml
- uses: zaunchat/.github/actions/release-notes@master
  id: notes
  with:
    product: zaun-client
    version: ${{ steps.v.outputs.version }}
    tag: ${{ steps.v.outputs.tag }}
    previous: ${{ steps.v.outputs.previous }}
    channel: stable
    paths: |
      zaun
    cloudflare-account-id: ${{ vars.CLOUDFLARE_ACCOUNT_ID }}
    cloudflare-api-token: ${{ secrets.CLOUDFLARE_AI_TOKEN }}
- run: gh release create … --notes-file "${{ steps.notes.outputs.file }}"
```

Models are tried in order: `@cf/deepseek-ai/deepseek-v4.1-flash-1017`, then
`@cf/openai/gpt-oss-120b`.

### Credentials

- `CLOUDFLARE_ACCOUNT_ID`: an organization **variable**.
- `CLOUDFLARE_AI_TOKEN`: an organization **secret**, a Cloudflare API token made from the
  "Workers AI" template (Workers AI Read and Edit) on that account: Cloudflare dashboard →
  My Profile → API Tokens → Create Token.

## `rust-cache-r2`

sccache with Cloudflare R2 (bucket `zaunchat-ci-cache`) as its storage, shared by every job,
run and repository. The bucket's lifecycle rule deletes each object 7 days after it was
written (an entry still in use is written again on its next miss), and aborts unfinished
uploads after a day, so nothing stale stays. It also turns off debug info and incremental
builds for CI (smaller entries, faster builds). Without credentials it does nothing.

```yaml
- uses: zaunchat/.github/actions/rust-cache-r2@<sha> # master
  with:
    account-id: ${{ vars.CLOUDFLARE_ACCOUNT_ID }}
    access-key-id: ${{ secrets.R2_CACHE_ACCESS_KEY_ID }}
    secret-access-key: ${{ secrets.R2_CACHE_SECRET_ACCESS_KEY }}
```

Use it instead of `Swatinem/rust-cache` (not both: the target directory would be cached
twice). Never in a job that holds signing keys or other release secrets: pull requests from
the same repository can write to the cache.

Credentials: an R2 API token with Object Read & Write on `zaunchat-ci-cache` only, as the
organization secrets `R2_CACHE_ACCESS_KEY_ID` and `R2_CACHE_SECRET_ACCESS_KEY`.

## `r2-output-cache`

Build outputs in R2 under one **exact** key: a restore gets the files saved under that key or
nothing (there are no fallback keys, so nothing built from other inputs is ever reused), and a
save stores them only when the key is new. Make the key name every input of the outputs (a
`hashFiles(…)` of the sources, lockfiles and toolchain file, the runner's OS and architecture,
and the workflow file when it holds the build commands). The bucket's lifecycle rule deletes
each object 7 days after it was written. Objects live under `outputs/<owner>/<repo>/`.

```yaml
- id: wasm
  uses: zaunchat/.github/actions/r2-output-cache@<sha> # master
  with:
    key: examples-${{ hashFiles('examples/**', 'Cargo.lock', 'rust-toolchain.toml') }}
    path: target/wasm32-wasip2/release/*.wasm
    account-id: ${{ vars.CLOUDFLARE_ACCOUNT_ID }}
    access-key-id: ${{ secrets.R2_CACHE_ACCESS_KEY_ID }}
    secret-access-key: ${{ secrets.R2_CACHE_SECRET_ACCESS_KEY }}
- if: steps.wasm.outputs.hit != 'true'
  run: cargo build --release --target wasm32-wasip2 --locked
- if: steps.wasm.outputs.hit != 'true'
  uses: zaunchat/.github/actions/r2-output-cache@<sha> # master
  with:
    mode: save
    key: …the same key…
    path: target/wasm32-wasip2/release/*.wasm
    …the same credentials…
```

`path` takes one file, directory or glob per line, relative to the workspace or under `~/`.
Without credentials, the AWS CLI or zstd it does nothing (`enabled` is false, restores miss).
It works on Linux and Windows runners (Git Bash). Like `rust-cache-r2`, never use it in a job
that builds release artifacts or holds release secrets: pull requests from the same repository
can write to the bucket.

## `fix-yanked` and `fix-yanked/commit`

A crate yanked from crates.io after it entered `Cargo.lock` is a warning in each repository's
`deny.toml` (`yanked = "warn"`), so it never turns CI red or holds back a release. A daily
workflow in each Rust repository fixes it instead: `fix-yanked` finds the yanked crates with
cargo deny (every member and feature, the directory's `deny.toml` applied) and runs
`cargo update -p <name>@<version>` for them (together, then one by one if that fails). The
repository's own checks run next; if they pass, `fix-yanked/commit` commits
`fix(deps): <crate> <new> (<old> was yanked)` as github-actions[bot], pushes it to the branch the
workflow runs on (never forced: if the branch moved, it fails and the next run tries again) and
starts CI there, since a push made with `GITHUB_TOKEN` starts no workflow. A crate that can't
move off its yanked version (a manifest pins it, or every newer compatible version is yanked)
is an error in the job summary and is left as it is.

```yaml
on:
  schedule:
    - cron: "23 4 * * *"
  workflow_dispatch:
    inputs:
      dry-run:
        description: Find, update and check; push nothing
        type: boolean
        default: false
permissions: {}
concurrency:
  group: fix-yanked
  cancel-in-progress: false
jobs:
  fix:
    runs-on: ubuntu-24.04
    permissions:
      contents: write # the fix's commit
      actions: write # start CI on it
    steps:
      - uses: actions/checkout@<sha> # v7.0.1
        with:
          persist-credentials: false
      - id: fix
        uses: zaunchat/.github/actions/fix-yanked@<sha> # master
        # with: { path: sources } when Cargo.lock is not at the root
      - if: steps.fix.outputs.changed == 'true'
        run: cargo test --workspace --locked # …the checks a lockfile change needs
      - if: steps.fix.outputs.changed == 'true'
        uses: zaunchat/.github/actions/fix-yanked/commit@<sha> # master
        with:
          message-file: ${{ steps.fix.outputs.message-file }}
          dry-run: ${{ inputs.dry-run || false }}
      - if: steps.fix.outputs.unfixed != '0'
        run: exit 1 # a yanked crate is still there (see the summary)
```

Outputs: `found` (yanked crates in `Cargo.lock`), `changed`, `unfixed`, `message-file`. When the
workflow runs on another branch (by hand), it pushes there: a scratch branch with a yanked
version pinned tests the whole path without touching `main`. Release workflows make a dev
release from CI runs of pushes, and from CI runs on `main` that github-actions[bot] started.
