// Paste into the browser console on your Jira site (Cmd+Option+J); set appId to your own app's id.
fetch('/gateway/api/twg/cypher-queries', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Atlassian-Token': 'no-check' },
  body: JSON.stringify({
    appId: 'ari:cloud:ecosystem::app/5a853d43-fc69-4633-a2c0-b9c0f431eb8e',
    name: 'shipcheck-issue-prs',
    cypher: 'MATCH (item:JiraWorkItem {ari: $issueAri})-[:jira_work_item_links_external_pull_request]->(pr:ExternalPullRequest) RETURN pr',
    paramsSchema: [{ name: 'issueAri', type: 'ARI', required: true }],
  }),
}).then(async (r) => console.log(r.status, await r.text()));
