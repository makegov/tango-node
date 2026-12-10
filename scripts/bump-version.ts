/**
 * Bump the SDK's version in every file that carries it, and graduate CHANGELOG.md's `## [Unreleased]` into the new version's section.
 *
 * The version workflow runs it after folding changelog fragments; it neither commits nor tags.
 * Version sources: package.json, both version fields in package-lock.json, and src/version.ts when the repo has it (rewritten by `npm run generate-version`).
 *
 * Run: npx tsx scripts/bump-version.ts <patch|minor|major>
 *
 * Prints `previous=`, `version=`, and `files=` lines, ready to append to `$GITHUB_OUTPUT`.
 */

import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), "..");

export const BUMP_LEVELS = ["patch", "minor", "major"] as const;
export type BumpLevel = (typeof BUMP_LEVELS)[number];

const UNRELEASED_HEADING = "## [Unreleased]";
const VERSION_MODULE = "src/version.ts";

export interface BumpResult {
  previous: string;
  version: string;
  files: string[];
}

export function parseVersion(version: string): [number, number, number] {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`version ${JSON.stringify(version)} is not MAJOR.MINOR.PATCH`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function nextVersion(current: string, level: BumpLevel): string {
  const [major, minor, patch] = parseVersion(current);
  if (level === "major") return `${major + 1}.0.0`;
  if (level === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

type Json = Record<string, unknown>;

// npm writes both files as two-space JSON with a trailing newline, so a round trip changes nothing but the version.
function serialize(data: Json): string {
  return JSON.stringify(data, null, 2) + "\n";
}

export function setPackageVersion(text: string, version: string): string {
  const data = JSON.parse(text) as Json;
  data.version = version;
  return serialize(data);
}

export function lockVersions(text: string): string[] {
  const data = JSON.parse(text) as { version?: unknown; packages?: Record<string, { version?: unknown }> };
  return [data.version, data.packages?.[""]?.version].map(String);
}

export function setLockVersion(text: string, version: string): string {
  const data = JSON.parse(text) as Json & { packages?: Record<string, Json> };
  const root = data.packages?.[""];
  if (!root) throw new Error('package-lock.json has no packages[""] entry');
  data.version = version;
  root.version = version;
  return serialize(data);
}

export function graduateChangelog(text: string, version: string, date: string): string {
  const lines = text.split("\n");
  const at = lines.flatMap((line, index) => (line.trimEnd() === UNRELEASED_HEADING ? [index] : []));
  if (at.length !== 1) throw new Error(`CHANGELOG.md needs exactly one "${UNRELEASED_HEADING}" heading, found ${at.length}`);
  const start = at[0];
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
  const section = lines.slice(start + 1, end === -1 ? lines.length : end);
  // An empty section would publish a release with no notes; the fix is a fragment, or dropping the PR's version label.
  if (!section.some((line) => line.startsWith("- "))) throw new Error(`"${UNRELEASED_HEADING}" has no entries to release`);
  if (lines.some((line) => line.startsWith(`## [${version}]`))) throw new Error(`CHANGELOG.md already has a section for ${version}`);
  lines.splice(start + 1, 0, "", `## [${version}] - ${date}`);
  return lines.join("\n");
}

// The release date is MakeGov's calendar day, not the runner's UTC one.
export function todayInNewYork(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function bumpRepo(root: string, level: BumpLevel, date: string): BumpResult {
  const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
  const write = (file: string, text: string) => fs.writeFileSync(path.join(root, file), text);

  const pkg = read("package.json");
  const lock = read("package-lock.json");
  const previous = String((JSON.parse(pkg) as Json).version);
  const drifted = lockVersions(lock).filter((value) => value !== previous);
  if (drifted.length > 0) throw new Error(`package-lock.json carries ${drifted.join(", ")} but package.json is ${previous}; run npm install first`);

  const version = nextVersion(previous, level);
  const changelog = graduateChangelog(read("CHANGELOG.md"), version, date);

  write("package.json", setPackageVersion(pkg, version));
  write("package-lock.json", setLockVersion(lock, version));
  write("CHANGELOG.md", changelog);
  const files = ["package.json", "package-lock.json", "CHANGELOG.md"];

  if (fs.existsSync(path.join(root, VERSION_MODULE))) {
    // The generator's progress line goes to stderr: stdout is reserved for the `key=value` lines `$GITHUB_OUTPUT` parses.
    execFileSync("npm", ["run", "--silent", "generate-version"], { cwd: root, stdio: ["ignore", 2, 2] });
    files.push(VERSION_MODULE);
  }
  return { previous, version, files };
}

function main(argv: string[]): number {
  const level = argv[0] as BumpLevel;
  if (argv.length !== 1 || !BUMP_LEVELS.includes(level)) {
    process.stderr.write(`usage: bump-version.ts <${BUMP_LEVELS.join("|")}>\n`);
    return 2;
  }
  try {
    const result = bumpRepo(REPO_ROOT, level, todayInNewYork());
    process.stdout.write(`previous=${result.previous}\nversion=${result.version}\nfiles=${result.files.join(" ")}\n`);
    return 0;
  } catch (error) {
    process.stderr.write(`bump-version: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

const isDirectRun = (() => {
  try {
    return process.argv[1] ? path.resolve(process.argv[1]) === __filename : false;
  } catch {
    return false;
  }
})();

if (isDirectRun) {
  process.exit(main(process.argv.slice(2)));
}
