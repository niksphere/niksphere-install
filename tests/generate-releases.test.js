const test = require("node:test");
const assert = require("node:assert");
const { buildReleases, fetchReleases } = require("../.github/scripts/generate-releases.js");

const url = (tag, name) => `https://x/${tag}/${name}`;
const release = (tag, assets, options = {}) => ({
  tag_name: tag,
  draft: false,
  prerelease: false,
  assets: assets.map((name) => ({ name, browser_download_url: url(tag, name) })),
  ...options,
});
const entry = (version, published_at) => ({ version, published_at, downloads: {}, specs: {} });

/** Returns a loader that serves the given manifests by tag and fails for all others, like a failed download. */
const manifestLoader = (manifests) => async (requested) => {
  const tag = Object.keys(manifests).find((t) => requested === url(t, "manifest.json"));
  if (!tag) throw new Error(`Failed to fetch ${requested}: HTTP 404`);
  return manifests[tag];
};

// Scenario: stable and insider releases of two products, not in chronological order.
// Invariant: they are grouped by channel and product without the "niksphere-" prefix, the newest first.
test("groups releases by channel and product, newest first", async () => {
  const releases = [
    release("cli-1", ["manifest.json"]),
    release("cli-2", ["manifest.json"]),
    release("engine-1", ["manifest.json"], { prerelease: true }),
  ];
  const result = await buildReleases(releases, manifestLoader({
    "cli-1": { "niksphere-cli": entry("v1", "2026-01-01T00:00:00Z") },
    "cli-2": { "niksphere-cli": entry("v2", "2026-02-01T00:00:00Z") },
    "engine-1": { "niksphere-engine": entry("v1-insider.1", "2026-01-01T00:00:00Z") },
  }));
  assert.deepStrictEqual(result.channels.stable.cli.map((r) => r.version), ["v2", "v1"]);
  assert.deepStrictEqual(Object.keys(result.channels.stable), ["cli"]);
  assert.deepStrictEqual(Object.keys(result.channels.insider), ["engine"]);
});

// Scenario: a manifest references its downloads and specs by file name, and has a spec per platform.
// Invariant: file names become download URLs, all other values are kept.
test("resolves file names to download URLs", async () => {
  const manifest = {
    "niksphere-cli": {
      ...entry("v1", "2026-01-01T00:00:00Z"),
      downloads: { "win-x64": { url: "nsp.exe", size: 1, sha256: "abc" } },
      specs: { usage: "usage.json", sbom: { "win-x64": "sbom.json" } },
    },
  };
  const result = await buildReleases(
    [release("cli-1", ["manifest.json", "nsp.exe", "usage.json"])], manifestLoader({ "cli-1": manifest }));
  const [cli] = result.channels.stable.cli;
  assert.deepStrictEqual(cli.downloads["win-x64"], { url: url("cli-1", "nsp.exe"), size: 1, sha256: "abc" });
  assert.deepStrictEqual(cli.specs, { usage: url("cli-1", "usage.json"), sbom: { "win-x64": "sbom.json" } });
});

// Scenario: a draft release, which is not public and has no manifest yet.
// Invariant: it is neither published nor does it fail the generation.
test("ignores drafts", async () => {
  const result = await buildReleases([release("cli-1", [], { draft: true })], manifestLoader({}));
  assert.deepStrictEqual(result, { channels: { stable: {}, insider: {} } });
});

// Scenario: the manifest of one of several releases cannot be downloaded.
// Invariant: the generation fails instead of leaving out the release.
test("fails if a manifest cannot be downloaded", async () => {
  const releases = [release("cli-1", ["manifest.json"]), release("cli-2", ["manifest.json"])];
  const loader = manifestLoader({ "cli-1": { "niksphere-cli": entry("v1", "2026-01-01T00:00:00Z") } });
  await assert.rejects(buildReleases(releases, loader), /cli-2\/manifest\.json: HTTP 404/);
});

// Scenario: a published release without a manifest.json, or whose manifest references a missing file.
// Invariant: the generation fails and names the release and the file.
test("fails if a release lacks an asset", async () => {
  await assert.rejects(buildReleases([release("cli-1", [])], manifestLoader({})),
    /Release cli-1 has no asset 'manifest\.json'/);

  const manifest = { ...entry("v1", "2026-01-01T00:00:00Z"), specs: { usage: "usage.json" } };
  await assert.rejects(
    buildReleases([release("cli-1", ["manifest.json"])], manifestLoader({ "cli-1": { "niksphere-cli": manifest } })),
    /Release cli-1 has no asset 'usage\.json'/);
});

// Scenario: a manifest without a publication date.
// Invariant: the generation fails, because the order of the releases would be undefined.
test("fails if the publication date is missing", async () => {
  const loader = manifestLoader({ "cli-1": { "niksphere-cli": entry("v1", undefined) } });
  await assert.rejects(buildReleases([release("cli-1", ["manifest.json"])], loader),
    /Release cli-1 has no valid 'published_at'/);
});

// Scenario: the repository has more releases than the GitHub API returns per page.
// Invariant: the releases of all pages are returned.
test("reads all pages of the release list", async () => {
  const pages = [Array(100).fill("a"), ["b"]];
  const requested = [];
  const result = await fetchReleases("o/r", "token", async (requestedUrl) => {
    requested.push(requestedUrl);
    return pages[requested.length - 1];
  });
  assert.strictEqual(result.length, 101);
  assert.deepStrictEqual(requested.map((u) => new URL(u).searchParams.get("page")), ["1", "2"]);
});
