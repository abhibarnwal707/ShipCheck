#!/usr/bin/env bash
# YOU run this (it creates commits). It pushes one branch per demo pull request.
#   scripts/demo-prs.sh /path/to/clone-of-shipcheck-demo-payments
# Opens the PRs too if the GitHub CLI (gh) is installed and logged in.
set -euo pipefail
cd "${1:?usage: demo-prs.sh <path to demo repo clone>}"

if ! git rev-parse --verify -q HEAD >/dev/null; then
  git checkout -b main
  echo "# Payments demo service" > README.md
  git add README.md
  git commit -m "Initial commit"
  git push -u origin main
fi
base=$(git branch --show-current)

open_pr() {
  local branch=$1 title=$2 file=$3
  git checkout -q -b "$branch" "$base"
  mkdir -p src
  printf '// %s\nexport const change = "%s";\n' "$title" "$branch" > "src/$file.js"
  git add "src/$file.js"
  git commit -q -m "$title"
  git push -q -u origin "$branch"
  if command -v gh >/dev/null; then gh pr create --base "$base" --head "$branch" --title "$title" --body "$title"; fi
  git checkout -q "$base"
}

open_pr PAY-304-idempotency-keys "PAY-304 Add idempotency keys to refunds" idempotency
open_pr PAY-305-refund-currency  "PAY-305 Validate refund currency"        currency
open_pr PAY-308-partial-refunds  "PAY-308 Handle partial refunds"          partial
open_pr PAY-309-refund-webhook   "PAY-309 Add refund webhook"              webhook
open_pr PAY-311-refund-retries   "Refactor refund retries"                 retries
open_pr PAY-320-checkout-load    "PAY-320 Load test checkout"              load
