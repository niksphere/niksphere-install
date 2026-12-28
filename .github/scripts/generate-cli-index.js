// Generates cli/<channel>.txt and cli/<version>.txt from releases.json. install.ps1 and install.sh read these
// files, because a shell cannot parse JSON without additional tools. Each line describes one platform:
//
//   <platform> <sha256> <url>
//
// Releases without checksums are left out: they are older than "nsp self install" and cannot install themselves.
const fs = require("fs");
const path = require("path");

/** Returns the index files as a map from file name to content. */
function buildIndex(manifest) {
  const files = {};
  for (const [channel, components] of Object.entries(manifest.channels)) {
    const installable = (components.cli || []).filter((release) => {
      const downloads = Object.values(release.downloads);
      return downloads.length > 0 && downloads.every((d) => /^[0-9a-f]{64}$/.test(d.sha256));
    });
    for (const release of installable) {
      const lines = Object.entries(release.downloads).map(([platform, d]) => `${platform} ${d.sha256} ${d.url}\n`);
      files[`${release.version}.txt`] = lines.join("");
    }
    // Releases are sorted from newest to oldest
    if (installable.length > 0) files[`${channel}.txt`] = files[`${installable[0].version}.txt`];
  }
  return files;
}

module.exports = { buildIndex };

if (require.main === module) {
  const root = path.join(__dirname, "../..");
  const files = buildIndex(JSON.parse(fs.readFileSync(path.join(root, "releases.json"), "utf8")));
  const target = path.join(root, "cli");
  // Recreated as a whole, so that deleted releases disappear
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target);
  for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(target, name), content);
  console.log(`Generated ${Object.keys(files).length} CLI index files.`);
}
