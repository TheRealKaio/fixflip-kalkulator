#!/usr/bin/env bash
# Keep the static PDF verifier and browser report tests on the same pinned runtime.
set -euo pipefail
npm install --prefix /tmp/nic-pdf-check jspdf@2.5.1 linkedom@0.18.12 hyphen@1.10.6 --silent
