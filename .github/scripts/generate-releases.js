// Generates releases.json from the GitHub releases of this repository. Every release contains a manifest.json that
// describes its product; releases.json combines them by channel and product, sorted from newest to oldest.
//
// Any release that cannot be read fails the generation. The Pages deployment then keeps the previous version online
// instead of publishing an incomplete list.
const fs = require("fs");
const path = require("path");

const PAGE_SIZE = 100;

async function fetchJson(url, headers = {}) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  return response.json();
}

/** Returns all releases of the repository, including those beyond the first page of the GitHub API. */
async function fetchReleases(repository, token, loadJson = fetchJson) {
  const releases = [];
  for (let page = 1; ; page++) {
    const batch = await loadJson(
      `https://api.github.com/repos/${repository}/releases?per_page=${PAGE_SIZE}&page=${page}`,
      { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" }
    );
    releases.push(...batch);
    if (batch.length < PAGE_SIZE) return releases;
  }
}

/** Returns the download URL of an asset, which the manifest of a release references by its file name. */
function assetUrl(release, name) {
  const asset = release.assets.find((a) => a.name === name);
  if (!asset) throw new Error(`Release ${release.tag_name} has no asset '${name}'.`);
  return asset.browser_download_url;
}

/** Combines the manifests of all published releases. */
async function buildReleases(releases, loadJson = fetchJson) {
  const published = releases.filter((release) => !release.draft);
  const manifests = await Promise.all(published.map((release) => loadJson(assetUrl(release, "manifest.json"))));

  const channels = { stable: {}, insider: {} };
  published.forEach((release, i) => {
    const channel = channels[release.prerelease ? "insider" : "stable"];
    for (const [key, entry] of Object.entries(manifests[i])) {
      if (Number.isNaN(Date.parse(entry.published_at))) {
        throw new Error(`Release ${release.tag_name} has no valid 'published_at' for '${key}'.`);
      }
      for (const download of Object.values(entry.downloads)) download.url = assetUrl(release, download.url);
      for (const [spec, value] of Object.entries(entry.specs)) {
        // Specs per platform (e.g. "sbom") are objects and keep their file names
        if (typeof value === "string") entry.specs[spec] = assetUrl(release, value);
      }
      const product = key.replace(/^niksphere-/, "");
      (channel[product] ??= []).push(entry);
    }
  });

  for (const products of Object.values(channels)) {
    for (const entries of Object.values(products)) {
      entries.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
    }
  }
  return { channels };
}

module.exports = { buildReleases, fetchReleases };

async function main() {
  const { GITHUB_REPOSITORY, GH_TOKEN } = process.env;
  if (!GITHUB_REPOSITORY) throw new Error("GITHUB_REPOSITORY is not set.");
  if (!GH_TOKEN) throw new Error("GH_TOKEN is not set.");

  const releases = await fetchReleases(GITHUB_REPOSITORY, GH_TOKEN);
  const manifest = await buildReleases(releases);
  fs.writeFileSync(path.join(__dirname, "../..", "releases.json"), JSON.stringify(manifest, null, 2));
  console.log(`Generated releases.json from ${releases.length} releases.`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
