const test = require("node:test");
const assert = require("node:assert");
const { buildIndex } = require("../.github/scripts/generate-cli-index.js");

const sha = "a".repeat(64);
const release = (version, sha256) => ({ version, downloads: { "win-x64": { url: `https://x/${version}.exe`, sha256 } } });

// Scenario: a channel has several releases, the newest first.
// Invariant: every release gets a file of its own, and the file of the channel describes the newest one.
test("writes one file per release and channel", () => {
  const files = buildIndex({ channels: { insider: { cli: [release("v2", sha), release("v1", sha)] } } });
  assert.deepStrictEqual(Object.keys(files).sort(), ["insider.txt", "v1.txt", "v2.txt"]);
  assert.strictEqual(files["insider.txt"], `win-x64 ${sha} https://x/v2.exe\n`);
});

// Scenario: releases from before the introduction of checksums, and a channel without CLI releases.
// Invariant: they are not offered, so the installers report them as not found.
test("leaves out releases without checksums", () => {
  assert.deepStrictEqual(buildIndex({ channels: { stable: { cli: [release("v1", undefined)] }, insider: {} } }), {});
});
