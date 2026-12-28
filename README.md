# Niksphere Distribution & Installation Hub

This repository is the central distribution hub for the **Niksphere** ecosystem. It serves two primary purposes:
1. Hosts the static files and installation scripts for **[install.niksphere.de](https://install.niksphere.de)**.
2. Contains the stable and insider releases of all products as [GitHub releases](https://github.com/niksphere/niksphere-install/releases).

## Release Index

`https://install.niksphere.de/releases.json` lists all releases by channel and product. It is not part of this repository: The workflow `pages.yml` generates it with `.github/scripts/generate-releases.js` from the `manifest.json` of every GitHub release and publishes it to GitHub Pages. The workflow runs after every release, after the cleanup of old insider releases and after every push to `main`. If a release cannot be read, the deployment fails and the previous version stays online.

## Installation Scripts

The installation scripts only download and verify the Niksphere CLI and then run `nsp self install`. They read `cli/<channel>.txt` or `cli/<version>.txt`, which `.github/scripts/generate-cli-index.js` generates from `releases.json` in the same workflow.

## Tests

Run the tests with `node --test tests/` and `Invoke-Pester tests/`.
