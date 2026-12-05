---
title: "Logtide 1.8.0: Our p95 Was Wrong (Metrics Rebuilt, Plus MCP for AI Agents)"
description: "Logtide 1.8.0 rebuilds Metrics around hosts and services, fixes histogram percentiles, adds metric alerts and ships an MCP endpoint for AI agents."
pubDate: 2026-12-05
author: "Giuseppe Pollio"
tags:
  - "release"
  - "metrics"
  - "mcp"
  - "logtide"
keywords:
  - "logtide 1.8.0"
  - "opentelemetry metrics explorer"
  - "otlp histogram percentiles"
  - "metric alerts self hosted"
  - "mcp server observability"
  - "mcp logs traces metrics"
---

The 1.7.0 post ended with a list of what was next: UPS and RAID monitoring, Redfish, per-host thresholds, a domain expiry check, horizontal scaling. Logtide 1.8.0 shipped yesterday and it contains none of them. That list is still the list. What happened instead is that the hardware agent broke the Metrics page, and fixing it turned into a rewrite.

Here is the chain. 1.7.0 added Hardware Health. Eleven days later, 1.7.2 taught the agent to send host resource metrics too: CPU, memory, filesystems, network, load. So for the first time a lot of Logtide instances had several hosts sending the same metric names. And the old Metrics page averaged every host of a service into one line. Three servers, one line. A disk at 93% and two at 20% make a chart that says 44% and looks fine.

There was something worse underneath. The p95 of a histogram metric was computed over its running sum, not from its buckets. It drew a line, and the line was not the p95 of anything. Rates of delta counters were wrong too, because delta and cumulative sums were treated the same way. I knew about the first one: the design doc for this release, written on November 25, lists "histogram percentiles computed from bucket data" under non-goals. It did not stay there. Shipping a new explorer with a p95 option that lies seemed worse than shipping late.

So 1.8.0 is 282 commits, and the headline is Metrics rebuilt from scratch. The rest is an MCP endpoint, so an AI agent can read your logs, traces and metrics with a token you scope yourself.

If you're new here: Logtide is an open-source log management and SIEM platform built for European SMBs. Privacy-first, self-hostable, GDPR-compliant. No Elastic cluster to babysit, just Docker Compose and the storage engine of your choice.

- 🌐 **Cloud**: [logtide.dev](https://logtide.dev)
- 💻 **GitHub**: [logtide-dev/logtide](https://github.com/logtide-dev/logtide)
- 📖 **Docs**: [logtide.dev/docs](https://logtide.dev/docs)

---

## What's New

### Metrics, organized around who sends the data

The old page started from a list of metric names. That is the wrong first question. When something is off you do not think "let me look at `system.memory.utilization`", you think "what is wrong with that box". So the first screen is now **Sources**: every host and every service that sends metrics, across all the projects of the organization, in one table per kind.

Hosts show status, CPU, memory, the fullest disk, network and load. Services show requests per second, error rate and p95. The worst status sorts first, and every status that is not healthy says why: "Disk / at 93%", "No data for 14 min". The thresholds are fixed for now (a host is critical at 95% CPU or memory, or 90% on its fullest disk; a service at 5% errors). Per-host thresholds were on the 1.7.0 list and they still are.

What decides whether something is a host or a service is two resource attributes, `host.name` and `service.name`. One data point can carry both, and when it does Logtide links the two: the host page lists the services running on it, and the service page lists its hosts.

Click a host and you get its page: Resources (CPU by state, memory, load, swap, filesystems by mountpoint, disk and network throughput), Hardware, Services, Logs, Traces, and every metric it sends. The Hardware tab is the page that 1.7.0 put under Monitor, now sitting next to the CPU and disk charts of the same machine, which is where it should have been from the start. A service page has requests, errors and latency, its hosts, logs and traces.

A service does not need tracing to get those three numbers. If it sends the `http.server.request.duration` histogram (or the older `http.server.duration`), requests per second, error rate and p95 are computed from that.

### Explore

The second view is an explorer, for when the host page does not answer the question.

One chart holds up to six queries, A to F, each on one metric. A query can be filtered and grouped by resource attributes (`host.name`, `service.name`, `k8s.pod.name`) or by data point attributes (the CPU state, a mountpoint, an HTTP status code). Aggregation is two explicit steps: how to combine the points of one series inside an interval (avg, sum, rate, p95 and so on), and how to combine the series that land in the same group. The default for the second step follows the first, so the network rate of a host is the sum of its interfaces and the fullest disk is the max of its mountpoints.

Then formulas. The share of failed requests per service is query A (the request rate filtered on `http.response.status_code >= 500`), query B (the same without the filter), both grouped by `service.name`, and:

```
A / B * 100
```

Grouped queries keep the top N series and fold the rest into one called "Other", so a group by with 400 values still draws something readable. Grouping by a host, service or container gives one small chart per source by default instead of forty lines in one. You can compare with the previous hour, day or week, and the link you copy holds the whole query.

The third view is the **Catalog**: every metric with its type, unit, description, the sources that send it and the dashboards that read it. Units deserve a line of their own. The unit and description sent over OTLP used to be dropped at ingestion. They are stored now, so axes, legends and alert thresholds say bytes, milliseconds and percent instead of bare numbers.

### The part that was wrong

This is the fix behind the title, so here is exactly what changed.

| | Before 1.8.0 | 1.8.0 |
| --- | --- | --- |
| p95 of a histogram | computed over the running sum | computed from the buckets, on every storage engine |
| Cumulative histograms | used as they arrived | turned into per-interval deltas, counter resets handled |
| Exponential histograms | same problem | converted to a fixed bucket grid at ingest, then the same bucket math |
| Rate of a delta counter | wrong, treated like a cumulative one | told apart using the OTLP aggregation temporality |
| Several hosts, one metric | averaged into one line | split by host or any resource attribute |

If you built dashboards on histogram percentiles or counter rates before 1.8.0, the numbers on them will change after the upgrade. The new ones are the correct ones.

### Metric alerts

Any explorer query can become an alert rule with "Create alert". The dialog takes its name and a starting threshold from the query and shows the last hour with the threshold line on it, so you see what the rule would have done before you save it.

A rule is: above or below a threshold, over a window of 1 minute to 1 hour, for N checks in a row. Checks run every minute. If the query is grouped, the condition applies to each group on its own, so one rule on filesystem utilization grouped by `host.name` covers every host you have and every host you add later. All groups are evaluated before the top N cut, so a breaching host cannot hide behind it.

They are ordinary alert rules after that: same notification channels, incidents, snooze, re-notify and webhooks as the log based ones.

One decision worth explaining is what happens when a group stops sending data. A check with no data is neither a breach nor a recovery. The alert keeps its state and sends nothing. After 10 checks and at least an hour of silence, a firing alert is resolved with the reason "no data". A metric alert is not the tool for "this machine is gone", and pretending it is would mean a page for every restart. For that there are heartbeat monitors.

### Dashboards: variables, and one click from a host page

A host or service page can be saved as a dashboard with the Customize button. The dashboard keeps every panel, gets a selector for the host or service at the top, and from there it is a normal dashboard: you can add panels from any other source. An app and the VPS it runs on can share one page.

That selector is a dashboard variable, which is new too, along with a project variable and a metrics panel that runs any explorer query across several projects. Existing metric chart and metric stat panels are converted automatically.

### An MCP endpoint for AI agents

The backend now answers `POST /mcp` with a Model Context Protocol endpoint. There is nothing extra to deploy, on self-hosted or on cloud. Point Claude Code, Cursor or any MCP client at it and the agent can search logs, read traces, query metrics, look at alerts, incidents and error groups, and wait for new logs to arrive while it tests something.

```bash
claude mcp add --transport http logtide https://logs.example.com/mcp \
  --header "Authorization: Bearer lta_..."
```

I am aware of how "we added AI" sounds in a release post from a product that sells privacy. So this is the section where I would rather list the limits than the features.

**It is read-only unless you say otherwise.** The credential is a new kind of token (`lta_` prefix, Settings > Access tokens). When you create one you pick the data kinds it can see out of nine (logs, traces, metrics, alerts, security, errors, monitoring, dashboards, sessions), the projects, and an optional expiry. Writing is a separate choice, per kind, available for five of them, and fixed at creation. An agent with write on alerts can create and snooze rules. One without it does not even see those tools in the list.

**No tool deletes anything.** Not with any token. An agent can create a dashboard, triage an incident, pause a monitor or schedule a maintenance. It cannot remove any of them.

**Writes go through the same checks as the REST API** (validation, limits, ownership, role) and are written to the audit log with the token that made them.

**Some things are never returned.** Webhook URLs, notification channel configuration, monitor credentials, and the email addresses of Logtide accounts (members, assignees, authors).

And the limit of that last one, because it matters: Logtide does not rewrite your own data on the way out. If your logs contain email addresses, an agent that reads those logs reads them too. The same goes for the session `user` field. Whatever the agent reads ends up in the context of the model behind it, so which model that is and which projects the token reaches are your call. PII masking at ingestion applies before any of this, as it always did.

Revoking a token or letting it expire takes effect immediately. A personal token is limited to what its user can access at the time of each request, not at the time it was created. Project API keys of type `full` also work on `/mcp`, read-only, for logs, traces, metrics and alerts.

The full tool list is in the [MCP docs](/docs/mcp/).

---

### Everything Else Worth Knowing

**GeoIP labels for tables** (#308). The GeoIP pipeline step also writes `geo_label`, the place without coordinates (`Rome, Italy`), which is what you want in a Top N panel. An optional `geo_hit` joins the place with the host the client reached, so one column ranks where requests come from and what they hit.

**Disabling a detection pack no longer deletes its rules.** They are turned off and kept, so detection history, exceptions and notification channels survive. This was a bug, and not a small one if you had tuned a pack and then toggled it.

**Incidents no longer mix projects.** Automatic grouping keeps detections of different projects in separate incidents.

**Operating system and CPU count on the host page**, with hardware agent 1.2.0. Older agents keep showing the kernel version.

**Access primitives for extensions.** Extensions can look up users and organizations, manage members and sessions, and register a login guard. Without extensions nothing changes.

**Monitor changes are audited**, with the monitor name and the changed field names, never its target or credentials.

---

## Upgrading

```bash
docker compose pull
docker compose up -d
```

Migrations 081 to 086 run on startup. They add the metric catalog, dashboard variables, metric alert rules and access tokens. Dashboard panels are converted to the new metrics panel on their own.

Two things to check. If the API and the frontend share one origin behind your own reverse proxy, route `/mcp` to the backend the same way as `/api` (the bundled Traefik compose file already does). And if you want the operating system and CPU count on host pages, pull the hardware agent too: the `1` tag now points at 1.2.0.

---

## What's Next

The honest answer is the list from the 1.7.0 post, unchanged, because 1.8.0 went somewhere else:

- **UPS monitoring** through NUT and **RAID controller** health.
- **Redfish**, for servers where IPMI is the worse option.
- **Per-host thresholds**, which now matter for the Sources screen as well as for Hardware Health.
- **Domain expiry check** for uptime monitors (#280).
- **Horizontal scaling strategy** for the whole stack (#221).

Full changelog: [1.8.0](/changelog/v1-8/). The reference for everything above is in the [Metrics](/docs/metrics/), [Dashboards](/docs/dashboards/) and [MCP](/docs/mcp/) docs.

If you send OTLP histograms to Logtide, look at your p95 charts after the upgrade and tell me if anything still looks off. And if you connect an agent over MCP, I want to know what it could not do. Open an issue, start a discussion, or drop a ⭐.

*🌊*
