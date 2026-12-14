# ShipCheck: Devpost text

Category: Apps for Software Teams

## Tagline
Jira says done. ShipCheck says whether you should ship, with evidence.

## Inspiration
Every release ends with the same question: are we good to ship? The answer is spread across Jira,
pull requests and Confluence, so teams answer it from memory.

## What it does
For any Jira release, ShipCheck returns a 0-100 score and a verdict (Ship, Ship with caution,
Hold). It finds unfinished work, open blockers outside the release, merges without approval, open
pull requests, docs older than the code and bus-factor risk. Every finding links to its evidence
and names an owner and a fix. The same report is available on a Jira page, to coding agents over
MCP, and to a Rovo agent.

## How we built it
A Forge app. One engine gathers context from Jira REST, Confluence search and pull requests, runs
pure check functions and scores them. A Custom UI project page, three GET actions, a `rovo:mcp`
module and a `rovo:agent` all call that engine. Reports are cached per user in Forge storage, so
nobody is served data gathered with someone else's permissions.

## Forge requirement
Forge app (`manifest.yml`) using `jira:projectPage`, `action`, `rovo:mcp` and `rovo:agent`,
integrating with Jira and Confluence.

## Bonus: Best app with Atlassian MCP
`rovo:mcp` in `manifest.yml` exposes `list-releases`, `get-release-readiness` and
`explain-finding` (`src/actions/`). A coding agent can check a release before it merges.
Video: [timestamp]

## Challenges
- Teamwork Graph's persisted query found the linked pull requests but returned no title, status or
  reviewers on our site. ShipCheck detects this, reads GitHub instead and says so in the report,
  so missing data can never raise the score.
- A shared report cache would have leaked data between users, so the cache is per user.

## What's next
Pull request details from Teamwork Graph, per-site repository settings, and check weights learned
from past releases.

## Links
- Install link: [paste]
- Video: [paste]
- Repository: https://github.com/abhibarnwal707/ShipCheck
