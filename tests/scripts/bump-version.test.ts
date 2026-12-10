import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  bumpRepo,
  graduateChangelog,
  nextVersion,
  parseVersion,
  setLockVersion,
  setPackageVersion,
  todayInNewYork,
} from "../../scripts/bump-version.js";

const REPO_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "..");

const CHANGELOG = [
  "# Changelog",
  "",
  "## [Unreleased]",
  "",
  "### Added",
  "",
  "- **New thing**: does it.",
  "",
  "## [1.5.0] - 2026-10-29",
  "",
  "### Added",
  "",
  "- Old thing.",
  "",
].join("\n");

function changedLines(before: string, after: string): string[] {
  const old = before.split("\n");
  return after.split("\n").filter((line, index) => line !== old[index]);
}

describe("nextVersion", () => {
  it.each([
    ["patch", "1.5.4"],
    ["minor", "1.6.0"],
    ["major", "2.0.0"],
  ] as const)("%s bump of 1.5.3 is %s", (level, expected) => {
    expect(nextVersion("1.5.3", level)).toBe(expected);
  });

  it("refuses a prerelease version", () => {
    expect(() => parseVersion("1.6.0-rc.1")).toThrow(/MAJOR\.MINOR\.PATCH/);
  });
});

describe("graduateChangelog", () => {
  it("opens the dated section under an emptied Unreleased", () => {
    const out = graduateChangelog(CHANGELOG, "1.6.0", "2026-12-10");
    expect(out.split("\n").slice(2, 9)).toEqual(["## [Unreleased]", "", "## [1.6.0] - 2026-12-10", "", "### Added", "", "- **New thing**: does it."]);
    expect(out.endsWith("## [1.5.0] - 2026-10-29\n\n### Added\n\n- Old thing.\n")).toBe(true);
  });

  it("refuses an Unreleased section with no entries", () => {
    const empty = CHANGELOG.replace("### Added\n\n- **New thing**: does it.\n\n", "");
    expect(() => graduateChangelog(empty, "1.6.0", "2026-12-10")).toThrow(/no entries/);
  });

  it("refuses a changelog without an Unreleased heading", () => {
    expect(() => graduateChangelog(CHANGELOG.replace("## [Unreleased]", "## Unreleased"), "1.6.0", "2026-12-10")).toThrow(/exactly one/);
  });

  it("refuses a version that already has a section", () => {
    expect(() => graduateChangelog(CHANGELOG, "1.5.0", "2026-12-10")).toThrow(/already has a section/);
  });
});

describe("todayInNewYork", () => {
  it("dates an evening release on the New York day, not the UTC one", () => {
    expect(todayInNewYork(new Date("2026-12-11T03:00:00Z"))).toBe("2026-12-10");
  });
});

describe("version rewrites on the committed files", () => {
  it("touch only the version in package.json", () => {
    const pkg = fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8");
    expect(changedLines(pkg, setPackageVersion(pkg, "9.9.9"))).toEqual(['  "version": "9.9.9",']);
  });

  it("touch only the two version fields in package-lock.json", () => {
    const lock = fs.readFileSync(path.join(REPO_ROOT, "package-lock.json"), "utf8");
    expect(changedLines(lock, setLockVersion(lock, "9.9.9"))).toEqual(['  "version": "9.9.9",', '      "version": "9.9.9",']);
  });
});

describe("bumpRepo", () => {
  let root: string;

  function writeRepo(lockVersion = "1.5.0", extra: Record<string, string> = {}, scripts: Record<string, string> = {}): void {
    const pkg = { name: "@makegov/tango-node", version: "1.5.0", scripts };
    const lock = {
      name: "@makegov/tango-node",
      version: lockVersion,
      lockfileVersion: 3,
      packages: { "": { name: "@makegov/tango-node", version: lockVersion } },
    };
    fs.writeFileSync(path.join(root, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
    fs.writeFileSync(path.join(root, "package-lock.json"), JSON.stringify(lock, null, 2) + "\n");
    fs.writeFileSync(path.join(root, "CHANGELOG.md"), CHANGELOG);
    for (const [file, text] of Object.entries(extra)) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text);
    }
  }

  const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "bump-version-"));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("moves every version source to the next version together", () => {
    writeRepo();
    expect(bumpRepo(root, "minor", "2026-12-10")).toEqual({
      previous: "1.5.0",
      version: "1.6.0",
      files: ["package.json", "package-lock.json", "CHANGELOG.md"],
    });
    expect(JSON.parse(read("package.json")).version).toBe("1.6.0");
    const lock = JSON.parse(read("package-lock.json"));
    expect([lock.version, lock.packages[""].version]).toEqual(["1.6.0", "1.6.0"]);
    expect(read("CHANGELOG.md")).toContain("## [Unreleased]\n\n## [1.6.0] - 2026-12-10\n");
  });

  it("regenerates src/version.ts through the repo's generator when it exists", () => {
    const generator =
      "import fs from 'node:fs';\nconst { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));\nfs.writeFileSync('src/version.ts', `export const SDK_VERSION = \"${version}\";\\n`);\n";
    writeRepo("1.5.0", { "src/version.ts": 'export const SDK_VERSION = "1.5.0";\n', "gen.mjs": generator }, { "generate-version": "node gen.mjs" });
    expect(bumpRepo(root, "patch", "2026-12-10").files).toContain("src/version.ts");
    expect(read("src/version.ts")).toBe('export const SDK_VERSION = "1.5.1";\n');
  });

  it("refuses a lockfile that has drifted from package.json, writing nothing", () => {
    writeRepo("1.4.1");
    expect(() => bumpRepo(root, "patch", "2026-12-10")).toThrow(/package-lock\.json carries 1\.4\.1/);
    expect(JSON.parse(read("package.json")).version).toBe("1.5.0");
    expect(read("CHANGELOG.md")).toBe(CHANGELOG);
  });
});
