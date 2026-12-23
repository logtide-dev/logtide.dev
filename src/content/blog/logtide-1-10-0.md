---
title: "Logtide 1.10.0: Sigma Rules That Admit They Can't Match (Plus Regex Search)"
description: "Logtide 1.10.0 rebuilds detection: Sigma rules that say if they can match your logs, one incident per attacker, regex search and pipelines on every engine."
pubDate: 2026-12-23
author: "Giuseppe Pollio"
tags:
  - "release"
  - "security"
  - "siem"
  - "logtide"
keywords:
  - "logtide 1.10.0"
  - "open source siem"
  - "sigma rules self hosted"
  - "mitre att&ck coverage"
  - "regex log search"
  - "log pipelines clickhouse"
---

The 1.9.0 post ended with the list I keep publishing: UPS and RAID monitoring, Redfish, per-host thresholds, a domain expiry check, horizontal scaling, and comparisons in the query language. This time two of them are done. Comparisons like `http.response.status_code:>=500` arrived in 1.9.2, and domain expiry is in 1.10.0, out today.

The rest of this release is about something that was never on the list: whether the security half of Logtide was telling you the truth.

A Sigma rule could be switched on, look healthy, and have no chance of ever matching, because nobody was sending the logs it reads. A rule with `count()` in it ignored the count and fired on every single match. One attacker trying a door a hundred times could look like a hundred problems. None of this was visible in the interface, and some of our own pages showed `count()` rules as if they worked. They have been corrected.

So most of 1.10.0 is detection you can judge for yourself. The rest is search, pipelines, and a fix for lost data that I would upgrade for on its own.

If you're new here: Logtide is an open-source log management and SIEM platform built for European SMBs. Privacy-first, self-hostable, GDPR-compliant. No Elastic cluster to babysit, just Docker Compose and the storage engine of your choice.

- 🌐 **Cloud**: [logtide.dev](https://logtide.dev)
- 💻 **GitHub**: [logtide-dev/logtide](https://github.com/logtide-dev/logtide)
- 📖 **Docs**: [logtide.dev/docs](https://logtide.dev/docs)

---

## What's New

### Rules that say whether they can work

![The list of rules, each with one status: running, off, draft, in test, or cannot run because it is not supported](/blog-images/logtide-1-10-0/rules.png)

Every rule now has one status, and it is an honest one. "Running" means your logs have what the rule reads. "Cannot match" means they do not, and the page of the rule says which logs or fields are missing. "Cannot run" means the rule uses a part of Sigma that Logtide does not support.

For that to work, Logtide has to know what each service sends. It recognizes common sources like sshd or nginx in your logs and asks you to confirm. After that, a public rule written for "Linux, sshd" finds your sshd logs without you editing it.

A rule can also be a draft or in test. In test it records what it finds, opens no incident and tells nobody. When you want to move it to production, you see how often it fired and how many incidents it would have opened. That is the number you need before switching on somebody else's rule.

Rules can come from your own git repository too, checked every night, applied at once or after your review.

About `count()`: it is still not supported. New rules that use it do not run, and the page says so. The ones you already had keep firing on every match, as before, and are marked. To count events, use an alert with a threshold.

### One attacker, one incident

![An incident with two rules that fired five times on sshd and nginx, all from the same address](/blog-images/logtide-1-10-0/incident.png)

Four wrong SSH passwords and then a command sent to an uploaded PHP file, all from the same address. Those are two rules and five detections, and there is one thing to look at.

Detections about the same public address now go into one incident, whatever the rule. For private addresses, users and hosts the rule is part of the group too, because those are often a proxy or the victim. A rule that fires from many different addresses becomes one campaign. When the grouping gets it wrong, you can merge and split.

You are also told less. A new incident is announced once, and its updates are collected.

### A risk score that explains itself

![A host with 390 points, the threshold at 100, the last seven days and its open incidents](/blog-images/logtide-1-10-0/entity.png)

Some attacks are made of small signs, none of them worth an incident. The risk score adds them up for each address and host: a medium detection is 15 points, a high one 40, repeats of the same rule count less each time, and the points halve every 24 hours. At 100 it opens an incident.

Every point is listed with the rule it came from. The score is a sum of signals and not a verdict, and the page says that as well.

It is off until you turn it on. Scores of people have a separate switch that only an owner can use, and only owners and admins see them. If the score of a person opens an incident, other members do not see the name. A log tool should not quietly rank your colleagues.

### Two detectors for what no single log shows

A Sigma rule looks at one log at a time. Two sign-ins, Milan at 9:00 and Singapore at 9:40, are both perfectly normal logs.

**Impossible travel** compares them. **Log volume** notices a service that writes far more than usual, or that goes quiet, which is often the worse news. You create them yourself, try them on past logs, and they start in test.

### ATT&CK coverage, with small numbers

![The coverage page: 8 of 206 techniques covered, and what to do next](/blog-images/logtide-1-10-0/coverage.png)

8 of 206. That is our demo shop, and I could have hidden it behind a nicer chart. But nobody covers all of ATT&CK, and a rule for logs you do not send covers nothing, so it does not count here.

What helps is the part below: which pack to switch on, which SigmaHQ rules fit the logs you already have, and how many techniques they look for.

Next to it there is a compliance report for NIS2, ISO 27001, GDPR, SOC 2 and PCI DSS. It collects evidence of what your rules found, to print or export. It does not make you compliant, and it never says that you are.

### Search with groups, OR and regex

![A search that joins the errors of one service with every request that took between 800 and 999 ms](/blog-images/logtide-1-10-0/search.png)

```
(service:checkout-api level:error) OR (~("handled in [89][0-9]{2}ms"))
```

Parentheses, OR between different fields, exclusions of a whole group, and regular expressions on the message or on a field. It works in search, live tail, log alerts, saved views, the API and MCP, and it gives the same answer on TimescaleDB, ClickHouse and MongoDB. [I wrote about why that is harder than it sounds](/blog/one-log-query-three-databases/) in November, and regex did not make it easier.

Every query you had before means what it meant.

### Log patterns

![The patterns view: similar messages grouped, with their share and the change from the previous hour](/blog-images/logtide-1-10-0/patterns.png)

Thousands of logs are often a few messages written many times. The new Patterns view groups them and compares them with another period: what is new, what is gone, what doubled. After a deploy, the new patterns are the messages that the release brought.

It reads up to 20,000 logs, at random when there are more, and counts that are estimates are marked with a `~`. A rare message can be missing from a sample, so do not take its absence as proof.

### Pipelines that work on every engine

This one is a bit embarrassing. You could save a pipeline on ClickHouse or MongoDB, and it did nothing (since 1.9.3 the page at least said so). Pipelines worked on TimescaleDB only, and there they ran after the log was stored, so a live tail or an alert could look before the fields existed.

Now they run before the log is stored, on all three engines, and every page and every rule sees the extracted fields. You can also try a pipeline on up to 50 of your real logs before you save it.

It has a cost. In our tests, one grok step took a backend on a single core from about 12,000 to 5,000 logs a second. Without pipelines the rate stayed within about 13% of 1.9.3.

### What an AI conversation costs

![A conversation with three turns, their tokens, the model of each turn and the cost](/blog-images/logtide-1-10-0/conversation-cost.png)

1.9.0 put AI conversations back together, with tokens. Now there is a price: per conversation and per turn, from the price of the model on that day, or your own price if you have a contract. When a cost is not complete, it says so.

You can search conversations by their first message, filter by model and errors, and export one.

---

## The Fix I Would Upgrade For

For this release we kept sending logs and stopped the database underneath. We should have done it earlier.

A log counts as lost here when Logtide answered "stored" and it was not there afterwards.

| Database stopped | Lost in 1.9.3 | Lost in 1.10.0 |
| --- | --- | --- |
| ClickHouse | 9,350 of 22,440 | 0 |
| TimescaleDB | 7,820 of 21,680 | 0 |
| MongoDB | 6,430 of 22,540 | 0 |

That is up to 42% of the logs that 1.9.3 had confirmed in the test, and the sender had no way to know. Now data is confirmed only once it is stored. If the database is down, the sender gets a 503 with `Retry-After` and has to send again, which OpenTelemetry SDKs and collectors do on their own. The price is that a batch sent again can store some logs twice. I prefer two copies to none.

---

## Everything Else Worth Knowing

**Issues from errors**: create a GitHub, Linear or Jira Cloud issue from an error group, or link one. You see and edit the text before it is sent.

**Domain expiry monitors** warn you before a registration runs out, from RDAP or WHOIS.

**New destinations**: Telegram, Pushover, ntfy and Jira Service Management. The delivery log shows every attempt and can send a message again.

**OTLP over gRPC** on port 4317, next to HTTP. Docker Compose does not publish the port until you ask.

**Wazuh, Grafana and Alertmanager** can send their alerts to Logtide.

**Syslog** in RFC 5424 and in the forward format of rsyslog was read wrong. A user reported it, and was right. A line that matches no format now arrives whole.

**The SDKs** for JavaScript, Python, Go, PHP, Ruby, .NET and Kotlin/Java have new releases with helpers for AI calls. If you use the Kotlin/Java SDK, please update.

---

## Upgrading

Read [the upgrade page](/docs/upgrade-1-10/) first. This time I mean it.

- **Take a backup.** Migrations run on startup, and 1.9 does not start on a migrated database. Without a backup there is no way back.
- **Take the new `docker-compose.yml`.** The old one does not pass the new variables, and the databases are now published on `127.0.0.1` only.
- **On ClickHouse and MongoDB, look at your saved pipelines.** They start to work now.
- **If you use the `logging` profile**, replace the three Fluent Bit files together.

Then:

```bash
docker compose pull
docker compose up -d
```

In our tests, with up to 5 million logs, the API answered about 30 seconds after the start.

---

## What's Next

The list, one more time, and shorter:

- **UPS monitoring** through NUT and **RAID controller** health.
- **Redfish**, for servers where IPMI is the worse option.
- **Per-host thresholds**.
- **Horizontal scaling strategy** for the whole stack (#221).

1.11 is planned around getting data in: native syslog with CEF, endpoints for Elasticsearch and Splunk agents, Prometheus remote write. Also SLOs, and status pages rebuilt from scratch. The [roadmap](/roadmap/) has all of it, without dates.

Full changelog: [1.10.0](/changelog/v1-10/). If you have never used the security part, start from [Security: how it works](/docs/security/).

If you try one thing after the upgrade, open Rules and see how many say "Cannot match". I would like to know your number. Open an issue, start a discussion, or drop a ⭐.

*🌊*
