/**
 * Set the SDK's version in every file that carries it.
 *
 * The version workflow runs it with the version `makegov/actions/release-plan` chose; `release-cut` then graduates the changelog, commits, and tags.
 * Version sources: package.json, both version fields in package-lock.json, and src/version.ts when the repo has it (rewritten by `npm run generate-version`).
 *
 * Run: npx tsx scripts/bump-version.ts X.Y.Z
 */

import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const REPO_ROOT = path.resolve(path.dirname(__filename), "..");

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

export function isNewer(candidate: string, current: string): boolean {
  const next = parseVersion(candidate);
  const now = parseVersion(current);
  const at = next.findIndex((part, index) => part !== now[index]);
  return at !== -1 && next[at] > now[at];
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

export function bumpRepo(root: string, version: string): BumpResult {
  const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
  const write = (file: string, text: string) => fs.writeFileSync(path.join(root, file), text);

  const pkg = read("package.json");
  const lock = read("package-lock.json");
  const previous = String((JSON.parse(pkg) as Json).version);
  if (!isNewer(version, previous)) throw new Error(`${version} is not newer than package.json's ${previous}`);
  const drifted = lockVersions(lock).filter((value) => value !== previous);
  if (drifted.length > 0) throw new Error(`package-lock.json carries ${drifted.join(", ")} but package.json is ${previous}; run npm install first`);

  write("package.json", setPackageVersion(pkg, version));
  write("package-lock.json", setLockVersion(lock, version));
  const files = ["package.json", "package-lock.json"];

  if (fs.existsSync(path.join(root, VERSION_MODULE))) {
    execFileSync("npm", ["run", "--silent", "generate-version"], { cwd: root, stdio: ["ignore", "inherit", "inherit"] });
    files.push(VERSION_MODULE);
  }
  return { previous, version, files };
}

function main(argv: string[]): number {
  if (argv.length !== 1) {
    process.stderr.write("usage: bump-version.ts X.Y.Z\n");
    return 2;
  }
  try {
    const result = bumpRepo(REPO_ROOT, argv[0]);
    process.stdout.write(`${result.previous} -> ${result.version}: ${result.files.join(", ")}\n`);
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
