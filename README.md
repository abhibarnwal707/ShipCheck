# ShipCheck

How ready is a Jira release to ship, and why? ShipCheck is a Forge app that reads a release's
issues, blocker links, pull requests and Confluence pages, scores it from 0 to 100
(**Ship / Ship with caution / Hold**) and shows the evidence for every point lost.

One engine, three surfaces: a Jira project page, a Rovo agent, and a Rovo MCP server.
The score is deterministic code. Rovo only explains the report.

## Install

Needs Node.js 22 or newer, `npm install -g @forge/cli`, `forge login`, and a Jira + Confluence
Cloud site.

```bash
npm install && npm --prefix static/ui install
npm run build:ui
forge register shipcheck        # once; writes your app id into manifest.yml
forge deploy
forge install                   # choose Jira; repeat for Confluence; add --upgrade after scope changes
```

Admin steps: approve the Teamwork Graph scopes at install, and enable MCP exposure for the app in
Atlassian Administration.

## Pull request data

- **Teamwork Graph (default):** register the queries in [docs/twg-queries.md](docs/twg-queries.md).
- **GitHub fallback:**

  ```bash
  forge variables set PR_SOURCE github
  forge variables set GITHUB_REPO owner/name
  forge variables set --encrypt GITHUB_TOKEN <read-only token>
  forge deploy
  ```

## Demo data

```bash
ATL_SITE=https://you.atlassian.net ATL_EMAIL=you@example.com ATL_TOKEN=... npm run seed
```

Creates project PAY, release 2.4 (18 done issues), the open bug PAY-322 that blocks PAY-311, and
the runbook page. Then connect GitHub for Jira to a demo repo and run `scripts/demo-prs.sh`.
Approve and merge every pull request from a second GitHub account, except
**Refactor refund retries**, which you merge without approval. Leave none open.
Expected result: **58/100, Ship with caution**.

## Use

- **Page:** open **ShipCheck** in a project's sidebar.
- **Rovo:** choose the ShipCheck agent and ask "Is our next release ready to ship?"
- **MCP:** add `https://mcp.atlassian.com/forge/<app id UUID>` to your coding agent and ask
  "Is Payments 2.4 safe to ship?"

## Scoring

| Check | Points per failure | Maximum |
|---|---|---|
| Unfinished work (forces Hold) | 10 | 30 |
| Open blocker outside the release | 15 | 30 |
| Merged without approval | 12 | 24 |
| Open or draft pull request | 8 | 16 |
| Docs older than the newest merge | 10 | 20 |
| One person authored over 60% | 5 | 5 |

85 and above is Ship, 55 to 84 is Ship with caution, below 55 is Hold.

## Code map

`src/engine/` gathers and scores, `src/actions/` backs Rovo and MCP, `src/resolver.js` backs the
page in `static/ui/`, `prompts/agent.md` is the agent prompt. Tests: `npm test`.
