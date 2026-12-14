#!/usr/bin/env bash
# YOU run this (it creates commits). Run `npm run seed` first: it writes scripts/demo-keys.json.
#   scripts/demo-prs.sh
# Clones shipcheck-demo-payments next to this repo if needed, pushes one branch per demo
# pull request (named after its Jira key, so GitHub for Jira links it) and opens the PRs with gh.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
keys="$here/demo-keys.json"
[ -f "$keys" ] || { echo "Run npm run seed first."; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Run gh auth login first."; exit 1; }

owner=$(gh api user --jq .login)
repo="$owner/shipcheck-demo-payments"
clone="${1:-$here/../../shipcheck-demo-payments}"
[ -d "$clone/.git" ] || gh repo clone "$repo" "$clone"
cd "$clone"

if ! git rev-parse --verify -q HEAD >/dev/null; then
  git checkout -q -b main
  echo "# Payments demo service" > README.md
  git add README.md
  git commit -q -m "Initial commit"
  git push -q -u origin main
fi
base=$(git symbolic-ref --short HEAD)

node -e '
  const d = require(process.argv[1]);
  for (const p of d.pullRequests) console.log([p.key, p.slug, p.title].join("\t"));
' "$keys" | while IFS=$'\t' read -r key slug title; do
  branch="$key-$slug"
  if git ls-remote --exit-code --heads origin "$branch" >/dev/null; then
    echo "Skipping $branch: already pushed"
    continue
  fi
  git checkout -q -b "$branch" "$base"
  mkdir -p src
  printf '// %s\nexport const change = "%s";\n' "$title" "$slug" > "src/$slug.js"
  git add "src/$slug.js"
  git commit -q -m "$title"
  git push -q -u origin "$branch"
  gh pr create --repo "$repo" --base "$base" --head "$branch" --title "$title" --body "Part of release 2.4 ($key)."
  git checkout -q "$base"
done

echo
echo "Done. From a second GitHub account, approve and merge every PR except the one titled"
echo "'... Refactor refund retries'. Merge that one yourself with no approval. Leave none open."
gh pr list --repo "$repo"
