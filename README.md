# Niksphere Distribution & Installation Hub

This repository is the central distribution hub for the **Niksphere** ecosystem. It serves two primary purposes:
1. Hosts the static files and installation scripts for **[install.niksphere.de](https://install.niksphere.de)**.
2. Tracks all stable and insider release artifacts and docker packages inside `releases.json`.

The installation scripts only download and verify the Niksphere CLI and then run `nsp self install`. They read `cli/<channel>.txt` or `cli/<version>.txt`, which `.github/scripts/generate-cli-index.js` generates from `releases.json`.

Run the tests with `node --test tests/`.
