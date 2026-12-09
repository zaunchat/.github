// The version a release gets, and (with APPLY=true) the manifests and Cargo.lock set to it.
//
//   MODE        dev | stable | set (set: write VERSION as given, any semver; for the build
//               jobs of a release whose version an earlier job chose)
//   TAG_PREFIX  the product's tag prefix: v, zaun-v, zreg-v
//   FILES       manifests, one per line; the first is the product's version:
//                 Cargo.toml#workspace.package   [workspace.package] version
//                 zaun/Cargo.toml#package        [package] version (the default for a .toml)
//                 zaun/package.json              "version"
//   BUMP        stable: patch | minor | major (ignored when VERSION is set)
//   VERSION     stable: an exact version, X.Y.Z
//   DEV_NUMBER  dev: the build number (the workflow's run number)
//   LOCK        Cargo.lock to update (default: Cargo.lock when it exists; "none" to skip)
//   APPLY       true: write the files
//
// Outputs (GITHUB_OUTPUT): version, tag, previous (the latest stable tag, or empty), current.
// Pure Node, no dependencies; git must be on PATH with the tags fetched.

import { execFileSync } from "node:child_process";
import fs from "node:fs";

const env = (k, d = "") => (process.env[k] ?? d).trim();
const fail = (msg) => {
  console.log(`::error::${msg}`);
  process.exit(1);
};

const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;
const parse = (v) => {
  const m = SEMVER.exec(v);
  return m && { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ?? null, text: v };
};
const cmp = (a, b) => a.major - b.major || a.minor - b.minor || a.patch - b.patch;
const text = (v) => `${v.major}.${v.minor}.${v.patch}`;
const bump = (v, kind) =>
  kind === "major"
    ? { major: v.major + 1, minor: 0, patch: 0 }
    : kind === "minor"
      ? { major: v.major, minor: v.minor + 1, patch: 0 }
      : { major: v.major, minor: v.minor, patch: v.patch + 1 };

// ---- manifests --------------------------------------------------------------------------------

function spec(line) {
  const [path, section] = line.split("#");
  if (path.endsWith(".json")) return { path, kind: "json" };
  if (path.endsWith(".toml")) return { path, kind: "toml", section: section || "package" };
  fail(`release-version: can't read a version from ${path}`);
}

/** [start, end) of the lines of `[section]` in a TOML file. */
function sectionLines(lines, section) {
  const start = lines.findIndex((l) => l.trim() === `[${section}]`);
  if (start < 0) return null;
  let end = start + 1;
  while (end < lines.length && !/^\s*\[/.test(lines[end])) end++;
  return [start + 1, end];
}

const TOML_VERSION = /^(\s*version\s*=\s*")([^"]*)(".*)$/;

function readVersion(f) {
  const src = fs.readFileSync(f.path, "utf8");
  if (f.kind === "json") return JSON.parse(src).version ?? fail(`${f.path} has no "version"`);
  const lines = src.split("\n");
  const range = sectionLines(lines, f.section) ?? fail(`${f.path} has no [${f.section}]`);
  for (let i = range[0]; i < range[1]; i++) {
    const m = TOML_VERSION.exec(lines[i]);
    if (m) return m[2];
  }
  fail(`${f.path} [${f.section}] has no version`);
}

function writeVersion(f, version) {
  const src = fs.readFileSync(f.path, "utf8");
  let out;
  if (f.kind === "json") {
    // The first "version" key (a package.json's own, near its top); formatting is kept.
    out = src.replace(/("version"\s*:\s*")[^"]*(")/, `$1${version}$2`);
  } else {
    const lines = src.split("\n");
    const [a, b] = sectionLines(lines, f.section);
    for (let i = a; i < b; i++) {
      if (TOML_VERSION.test(lines[i])) {
        lines[i] = lines[i].replace(TOML_VERSION, `$1${version}$3`);
        break;
      }
    }
    out = lines.join("\n");
  }
  if (out === src && readVersion(f) !== version) fail(`release-version: ${f.path} was not changed`);
  fs.writeFileSync(f.path, out);
}

/** The [package] name of a Cargo.toml, if it has one. */
function packageName(path) {
  const lines = fs.readFileSync(path, "utf8").split("\n");
  const range = sectionLines(lines, "package");
  if (!range) return null;
  for (let i = range[0]; i < range[1]; i++) {
    const m = /^\s*name\s*=\s*"([^"]+)"/.exec(lines[i]);
    if (m) return m[1];
  }
  return null;
}

/** Cargo.lock's local packages (no `source`) follow their manifests: a named [package] by
 * name, and a [workspace.package] bump every local package still at the old version. */
function updateLock(path, named, workspace) {
  const src = fs.readFileSync(path, "utf8");
  const blocks = src.split(/\n(?=\[\[package\]\]\n)/);
  let changed = 0;
  const out = blocks.map((block) => {
    if (!block.startsWith("[[package]]") || /\nsource = /.test(block)) return block;
    const name = /\nname = "([^"]+)"/.exec(block)?.[1];
    const version = /\nversion = "([^"]+)"/.exec(block)?.[1];
    let to = null;
    if (name && named.has(name)) {
      const n = named.get(name);
      if (version === n.from) to = n.to;
    } else if (workspace && version === workspace.from) to = workspace.to;
    if (!to) return block;
    changed++;
    return block.replace(`\nversion = "${version}"`, `\nversion = "${to}"`);
  });
  fs.writeFileSync(path, out.join("\n"));
  return changed;
}

// ---- the version --------------------------------------------------------------------------------

const mode = env("MODE");
if (!["dev", "stable", "set"].includes(mode)) fail("release-version: MODE is dev, stable or set");
const prefix = env("TAG_PREFIX", "v");
const files = env("FILES")
  .split("\n")
  .map((l) => l.trim())
  .filter(Boolean)
  .map(spec);
if (!files.length) fail("release-version: FILES is empty");

const current = readVersion(files[0]);
const currentV = parse(current) ?? fail(`release-version: ${files[0].path} has version "${current}"`);

const tags = execFileSync("git", ["tag", "--list", `${prefix}*`], { encoding: "utf8" })
  .split("\n")
  .map((t) => t.trim())
  .filter(Boolean)
  .map((tag) => ({ tag, v: parse(tag.slice(prefix.length)) }))
  // `v*` would also list `vX` of another prefix: only an exact prefix and a semver after it.
  .filter((t) => t.v);
const stables = tags.filter((t) => !t.v.pre).sort((a, b) => cmp(b.v, a.v));
const latest = stables[0] ?? null;

let version;
if (mode === "set") {
  version = env("VERSION").replace(/^v/, "");
  if (!parse(version)) fail(`release-version: "${version}" is not a version`);
} else if (mode === "stable") {
  const wanted = env("VERSION").replace(/^v/, "");
  if (wanted) {
    const v = parse(wanted);
    if (!v || v.pre) fail(`release-version: "${wanted}" is not a version like 1.2.3`);
    version = text(v);
  } else {
    const kind = env("BUMP", "patch");
    if (!["patch", "minor", "major"].includes(kind)) fail(`release-version: BUMP "${kind}"`);
    // From the latest release, but never below a manifest version set higher by hand and not
    // released yet; the first release of a product is its manifest's version.
    const next = latest ? bump(latest.v, kind) : currentV;
    version = text(latest && cmp(currentV, next) > 0 ? currentV : next);
  }
  if (latest && cmp(parse(version), latest.v) <= 0)
    fail(`release-version: ${version} is not newer than the latest release, ${latest.tag}`);
} else {
  const n = env("DEV_NUMBER") || env("GITHUB_RUN_NUMBER");
  if (!/^\d+$/.test(n)) fail("release-version: DEV_NUMBER is a whole number");
  // The next patch after the latest release, or the manifest's version when it was set higher
  // by hand (a minor or major already on its way).
  const next = latest ? bump(latest.v, "patch") : currentV;
  const base = cmp(currentV, next) > 0 ? currentV : next;
  version = `${text(base)}-dev.${n}`;
}
const tag = `${prefix}${version}`;
if (mode !== "set" && tags.some((t) => t.tag === tag)) fail(`release-version: the tag ${tag} already exists`);

if (env("APPLY") === "true") {
  const named = new Map();
  let workspace = null;
  for (const f of files) {
    const from = readVersion(f);
    writeVersion(f, version);
    console.log(`${f.path}: ${from} -> ${version}`);
    if (f.kind !== "toml") continue;
    if (f.section === "workspace.package") workspace = { from, to: version };
    else {
      const name = packageName(f.path);
      if (name) named.set(name, { from, to: version });
    }
  }
  const lock = env("LOCK") || (fs.existsSync("Cargo.lock") ? "Cargo.lock" : "none");
  if (lock !== "none" && (named.size || workspace)) {
    const n = updateLock(lock, named, workspace);
    if (!n) fail(`release-version: no local package in ${lock} was at the old version`);
    console.log(`${lock}: ${n} package(s) -> ${version}`);
  }
}

const out = { version, tag, previous: latest?.tag ?? "", current };
console.log(JSON.stringify(out));
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(
    process.env.GITHUB_OUTPUT,
    Object.entries(out)
      .map(([k, v]) => `${k}=${v}\n`)
      .join(""),
  );
}
