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
