# ShipCheck

**Build with context. Ship with confidence.** Jira can say every issue is Done while a change was
merged without review, a blocker is still open and the runbook is out of date. ShipCheck reads a
release's context across Jira, pull requests and Confluence, scores it from 0 to 100
(**Ship / Ship with caution / Hold**) and shows the evidence, owner and fix for every point lost.

A Forge app with one engine and three surfaces:

- a **Jira project page** (Custom UI, Atlaskit)
- a **Rovo MCP server**, so coding agents can ask "is this release safe to ship?"
- a **Rovo agent** that explains findings and drafts the go/no-go note

The score is deterministic code. AI only explains the report.

```mermaid
flowchart TD
  UI[Jira project page] --> E
  MCP[MCP clients] --> E
  AG[Rovo agent] --> E
  E["runShipCheck: gather, check, score"] --> J[Jira REST: issues and links]
  E --> C[Confluence: related pages]
  E --> P["Pull requests: Teamwork Graph, GitHub backup"]
  E --> K[Forge storage: cache and history]
```

## Checks

| Check | Points per failure | Maximum |
|---|---|---|
| Unfinished work (always forces Hold) | 10 | 30 |
| Open blocker outside the release | 15 | 30 |
| Merged without approval | 12 | 24 |
| Open or draft pull request | 8 | 16 |
| Docs older than the newest merge | 10 | 20 |
| One person authored over 60% | 5 | 5 |

85 and above is Ship, 55 to 84 is Ship with caution, below 55 is Hold. If a data source fails, its
checks are skipped (never counted as passed) and the report says so.

## Use it (installed from the install link)

1. Install the app on Jira, then on Confluence, and accept the scopes.
2. Open any project that has a release (fix version), then **ShipCheck** in the project's tabs.
3. **MCP:** an organization admin turns on the app's tools under
   *admin.atlassian.com → Apps → Sites → your site → Connected apps → ShipCheck*. Then:

   ```bash
   claude mcp add --transport http shipcheck https://mcp.atlassian.com/forge/5a853d43-fc69-4633-a2c0-b9c0f431eb8e
   ```

   Sign in with `/mcp` and ask "Is Payments 2.4 safe to ship?"
4. **Rovo** (needs Rovo on the site): pick the ShipCheck agent and ask
   "Is our next release ready to ship?"

### Demo data

```bash
ATL_SITE=https://you.atlassian.net ATL_EMAIL=you@example.com ATL_TOKEN=... npm run seed
```

Creates project PAY, releases 2.0 to 2.4 (18 done issues in 2.4), an open bug that blocks one of
them, and a runbook page. It never deletes anything. Needs `npm install` first and an API token.

**Known limit:** the pull request backup reads one public demo repository set in the app's
configuration. On a freshly seeded site its branch names match the seeded issue keys, so the pull
request checks work. The stale-docs check will pass there, because your runbook is newer than
those merges.

## Build from source

Needs Node.js 22 or newer, the Forge CLI and `forge login`.

```bash
npm install && npm --prefix static/ui install
npm run build:ui
forge register                  # your own app id
forge deploy
forge install                   # Jira, then run again for Confluence
```

Pull request source:

```bash
forge variables set PR_SOURCE github          # or: graph
forge variables set GITHUB_REPO owner/name
forge variables set --encrypt GITHUB_TOKEN <read-only token>   # avoids anonymous rate limits
forge variables set TWG_PR_QUERY_KEY <key>    # for graph, see docs/twg-queries.md
forge deploy
```

For your own demo pull requests: create an empty `shipcheck-demo-payments` repository, run
`gh auth login`, then `scripts/demo-prs.sh`.

## Code map

| Path | What it does |
|---|---|
| `manifest.yml` | Forge modules: `jira:projectPage`, `rovo:agent`, `action`, `rovo:mcp` |
| `src/engine/` | Gatherers, one pure function per check, scoring, cache |
| `src/actions/` | The three GET actions shared by Rovo and MCP |
| `src/resolver.js`, `static/ui/` | Project page |
| `prompts/agent.md` | Agent prompt |

`npm test` runs the unit tests; `npm run lint` lints.
