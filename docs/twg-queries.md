# Teamwork Graph persisted queries

Register both at https://teamwork-graph.atlassian.com/query-builder (you must be a contributor
on the app), then give ShipCheck the returned `queryKey`s:

    forge variables set TWG_PR_QUERY_KEY <key>
    forge variables set TWG_TEAM_QUERY_KEY <key>
    forge deploy

## 1. Issue to pull requests (`shipcheck-issue-prs`), param `issueAri` (type ARI)

The first relationship name below returns results on a real site. To register without the query builder,
use [register-pr-query.js](register-pr-query.js).

    MATCH (item:JiraWorkItem {ari: $issueAri})-[:jira_work_item_links_external_pull_request]->(pr:ExternalPullRequest)
    RETURN pr

The public docs list only the generic "Content entity links entity" relationship for this pair.
If the builder rejects the name above, or it returns no rows, try:

    MATCH (item:JiraWorkItem {ari: $issueAri})-[:content_entity_links_entity]->(pr:ExternalPullRequest)
    RETURN pr

## 2. User to team (`shipcheck-user-team`), param `userAri` (type ARI)

    MATCH (user:AtlassianUser {ari: $userAri})-[:atlassian_user_is_in_atlassian_team]->(team:AtlassianTeam)
    RETURN team

## Scopes (already in manifest.yml)

`read:graph:issue:jira`, `read:graph:pull-request:external`, `read:graph:user:atlassian`,
`read:graph:team:atlassian`. A missing scope returns empty results without an error.
