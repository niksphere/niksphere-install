const test = require("node:test");
const assert = require("node:assert");
const cleanupPackages = require("../.github/scripts/cleanup-packages.js");

// Scenario: a package has two old Insider versions, an old stable version and an untagged one.
// Invariant: only the older Insider version is deleted, because the latest one is always kept.
test("deletes only outdated Insider versions", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => ({ token: "t", manifests: [] }) }));
  const version = (id, created_at, ...tags) => ({ id, name: `sha256:${id}`, created_at, metadata: { container: { tags } } });
  const versions = [
    version(1, "2020-01-01", "v1.1.0-insider.9"),
    version(2, "2020-01-02", "v1.1.0-insider.10", "insider"),
    version(3, "2020-01-01", "v1.0.0", "latest"),
    version(4, "2020-01-01"),
  ];
  const deleted = [];
  const packages = {
    listPackagesForOrganization: "packages",
    getAllPackageVersionsForPackageOwnedByOrg: "versions",
    deletePackageVersionForOrg: async ({ package_version_id }) => deleted.push(package_version_id),
  };
  const github = {
    paginate: async (endpoint) => (endpoint === "packages" ? [{ name: "niksphere-engine" }] : versions),
    rest: { packages },
  };
  const core = { info() {}, warning: assert.fail, error: assert.fail };

  await cleanupPackages({ github, context: { repo: { owner: "niksphere" }, actor: "a" }, core }, false);

  assert.deepStrictEqual(deleted, [1]);
});
