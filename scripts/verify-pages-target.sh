#!/usr/bin/env bash
set -euo pipefail

expected_development_url="https://cjqolkchlxkhpwmkneya.supabase.co"
configured_url="${MOA_SUPABASE_URL%/}"

if [[ "$configured_url" != "$expected_development_url" ]]; then
  echo "::error::GitHub Pages is restricted to the approved MOA development Supabase project. Update VITE_SUPABASE_URL before deploying; production must remain separate."
  exit 1
fi

echo "GitHub Pages Supabase target is the approved MOA development project."
