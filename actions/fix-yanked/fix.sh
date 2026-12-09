#!/usr/bin/env bash
# Finds the yanked crates in Cargo.lock (cargo deny) and moves each off its yanked version
# (cargo update -p <name>@<version>). Writes the commit message and a job summary, and sets
# the outputs `found`, `changed`, `unfixed` and `message-file`. Run from the directory that
# holds Cargo.lock.
#
# Environment: DENY_ARGS (graph flags for cargo deny), DENY_TOOLCHAIN (the toolchain cargo deny
# runs `cargo metadata` with; empty for the directory's own), WORK (a scratch directory), and
# GITHUB_OUTPUT / GITHUB_STEP_SUMMARY (any file outside Actions).
set -euo pipefail

: "${WORK:?}" "${GITHUB_OUTPUT:?}" "${GITHUB_STEP_SUMMARY:?}"
mkdir -p "$WORK"
# Plain text: cargo update's lines go into the commit message.
export CARGO_TERM_COLOR=never
# Cargo.lock as the repository names it (sources/Cargo.lock).
lock="$(git rev-parse --show-prefix 2> /dev/null || true)Cargo.lock"
[[ -f Cargo.lock ]] || { echo "::error::No Cargo.lock in $PWD"; exit 1; }

# The packages in Cargo.lock, one "name version" per line.
packages() {
  python3 -I -c '
import sys, tomllib
with open("Cargo.lock", "rb") as f:
    for p in tomllib.load(f).get("package", []):
        print(p["name"], p["version"])
' | sort -u
}

# The yanked crates cargo deny reports, one "name version" per line, into $1. Its advisories
# check reads the crates.io index for every crate; real advisories are CI's business, so its
# exit status is not ours, but it must have finished (a summary) and read the index.
yanked() {
  local log="$1.log"
  local toolchain=()
  [[ -z "${DENY_TOOLCHAIN:-}" ]] || toolchain=(env "RUSTUP_TOOLCHAIN=$DENY_TOOLCHAIN")
  # shellcheck disable=SC2086 # DENY_ARGS is a list of flags
  "${toolchain[@]}" cargo deny --format json $DENY_ARGS check advisories > /dev/null 2> "$log" || true
  # Cargo and rustup may print plain lines between cargo deny's JSON ones.
  grep '^{' "$log" > "$1.json" || true
  if ! jq -e -s 'any(.[]; .type == "summary")' "$1.json" > /dev/null; then
    cat "$log" >&2
    echo "::error::cargo deny did not finish, so the yanked crates are unknown."
    exit 1
  fi
  if jq -e -s 'any(.[]; .type == "diagnostic" and (.fields.code // "" | test("index")))' "$1.json" > /dev/null; then
    jq -r 'select(.type == "diagnostic") | .fields.message' "$1.json" >&2
    echo "::error::cargo deny could not read the crates.io index, so the yanked crates are unknown."
    exit 1
  fi
  jq -r 'select(.type == "diagnostic" and .fields.code == "yanked") | .fields.graphs[].Krate
         | "\(.name) \(.version)"' "$1.json" | sort -u > "$1"
}

out() { echo "$1=$2" >> "$GITHUB_OUTPUT"; }

yanked "$WORK/yanked"
found=$(wc -l < "$WORK/yanked")
out found "$found"
out message-file "$WORK/message"
if [[ "$found" -eq 0 ]]; then
  echo "No yanked crates in $lock."
  echo "No yanked crates in \`$lock\`." >> "$GITHUB_STEP_SUMMARY"
  out changed false
  out unfixed 0
  exit 0
fi
echo "Yanked crates in $lock:"
sed 's/^/  /' "$WORK/yanked"

packages > "$WORK/before"

# cargo update runs with the directory's own toolchain (rust-toolchain.toml), as the checks after
# it do.
if command -v rustup > /dev/null; then
  rustup show active-toolchain > /dev/null 2>&1 || rustup toolchain install
fi

# All at once first (two yanked crates may pin each other, like serde and serde_core); one by
# one when that fails, so one that can't move doesn't hold back the others.
args=()
while read -r name version; do args+=(-p "$name@$version"); done < "$WORK/yanked"
if ! cargo update "${args[@]}" 2>&1 | tee "$WORK/update.log"; then
  echo "Updating them together failed; one by one:"
  mv "$WORK/update.log" "$WORK/together.log"
  : > "$WORK/update.log"
  while read -r name version; do
    grep -qx "$name $version" <(packages) || continue # moved by an earlier one
    cargo update -p "$name@$version" 2>&1 | tee -a "$WORK/update.log" || true
  done < "$WORK/yanked"
fi

packages > "$WORK/after"

# One "name new (old was yanked)" per crate that moved; the others are still yanked.
: > "$WORK/fixed"
: > "$WORK/unfixed"
while read -r name version; do
  if grep -qx "$name $version" "$WORK/after"; then
    echo "$name $version" >> "$WORK/unfixed"
    continue
  fi
  new=$(comm -13 <(grep "^$name " "$WORK/before" | cut -d' ' -f2) \
                 <(grep "^$name " "$WORK/after" | cut -d' ' -f2) | paste -sd/)
  [[ -n "$new" ]] || new=$(grep "^$name " "$WORK/after" | cut -d' ' -f2 | paste -sd/)
  if [[ -n "$new" ]]; then
    echo "$name $new ($version was yanked)" >> "$WORK/fixed"
  else
    echo "$name removed ($version was yanked)" >> "$WORK/fixed"
  fi
done < "$WORK/yanked"

# What cargo deny still finds after the update (a crate moved onto another yanked version
# would show here).
yanked "$WORK/still"
sort -u "$WORK/unfixed" "$WORK/still" -o "$WORK/unfixed"
unfixed=$(wc -l < "$WORK/unfixed")
fixed=$(wc -l < "$WORK/fixed")

if git diff --quiet -- Cargo.lock; then changed=false; else changed=true; fi
out changed "$changed"
out unfixed "$unfixed"

# The commit message: every crate in the subject when they fit, or the first and how many more
# (all of them in the body).
if [[ "$fixed" -gt 0 ]]; then
  joined=$(paste -sd, "$WORK/fixed" | sed 's/,/, /g')
  if [[ "$fixed" -eq 1 || ${#joined} -le 60 ]]; then
    subject="fix(deps): $joined"
  else
    subject="fix(deps): $(head -n 1 "$WORK/fixed") and $((fixed - 1)) more"
  fi
  {
    echo "$subject"
    echo
    if [[ "$fixed" -gt 1 && "$subject" != "fix(deps): $joined" ]]; then
      sed 's/^/- /' "$WORK/fixed"
      echo
    fi
    if grep -E '^ *(Updating|Downgrading|Adding|Removing) ' "$WORK/update.log" \
        | grep -v 'crates.io index' | sed 's/^ */    /' > "$WORK/moves"; then
      echo "cargo update:"
      echo
      cat "$WORK/moves"
    fi
  } > "$WORK/message"
fi

{
  echo "## Yanked crates in \`$lock\`"
  echo
  echo "| Crate | Yanked version | Now |"
  echo "|---|---|---|"
  while read -r name version; do
    if grep -qx "$name $version" "$WORK/unfixed"; then
      now="**still yanked**"
    else
      now=$(grep "^$name " "$WORK/fixed" | head -n 1 | cut -d' ' -f2)
    fi
    echo "| $name | $version | $now |"
  done < "$WORK/yanked"
  if [[ "$unfixed" -gt 0 ]]; then
    echo
    echo "**Not fixed:** cargo update could not move these off a yanked version (a manifest pins"
    echo "it, or every newer compatible version is yanked too). Raise or change the requirement by hand."
    echo
    echo '```'
    cat "$WORK/unfixed"
    echo
    cat "$WORK/together.log" "$WORK/update.log" 2> /dev/null || true
    echo '```'
  fi
} >> "$GITHUB_STEP_SUMMARY"

while read -r name version; do
  echo "::error title=Yanked crate not fixed::$name $version is yanked and cargo update could not move Cargo.lock off it."
done < "$WORK/unfixed"
if [[ -s "$WORK/message" ]]; then
  echo "Commit message:"
  sed 's/^/  /' "$WORK/message"
fi
