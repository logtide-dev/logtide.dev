---
title: "Logtide 1.9.0: Traces Rebuilt (Plus Span Alerts and AI Conversations)"
description: "Logtide 1.9.0 rebuilds traces: a faceted list, a new waterfall, span analytics by any attribute, span alerts, sampling and AI conversations turn by turn."
pubDate: 2026-12-19
author: "Giuseppe Pollio"
tags:
  - "release"
  - "tracing"
  - "opentelemetry"
  - "logtide"
keywords:
  - "logtide 1.9.0"
  - "opentelemetry trace viewer"
  - "self hosted distributed tracing"
  - "span analytics group by attribute"
  - "alerts on spans"
  - "gen_ai conversation tracing"
---

The 1.8.0 post ended with a list of what was next: UPS and RAID monitoring, Redfish, per-host thresholds, a domain expiry check, horizontal scaling. I wrote there that 1.8.0 contained none of it. Logtide 1.9.0 shipped yesterday, and it contains none of it either.

This time the reason is traces. Logtide has had them for a while: a list, a waterfall, a service map. Next to the products people compare us with, the gap was not subtle. On a 1440x900 screen with real data, four stat cards, an operations table and a histogram took the first 880 pixels, so the trace list started below the fold. The operations table was cut off before p50, p95 and p99, which the API had been returning all along. Inside a trace there was no zoom and no search. Span links were stored and never shown to anyone.

So 1.9.0 is 321 commits, and most of them are about traces: finding one, reading one, asking a question of all of them, and getting an alert when the answer changes. 1.9.1 followed the same day with two fixes, so that is the version to install.

If you're new here: Logtide is an open-source log management and SIEM platform built for European SMBs. Privacy-first, self-hostable, GDPR-compliant. No Elastic cluster to babysit, just Docker Compose and the storage engine of your choice.

- 🌐 **Cloud**: [logtide.dev](https://logtide.dev)
- 💻 **GitHub**: [logtide-dev/logtide](https://github.com/logtide-dev/logtide)
- 📖 **Docs**: [logtide.dev/docs](https://logtide.dev/docs)

---

## What's New

### A list you can filter by clicking

![The new trace list: volume and latency charts on top, facets with counts on the left, one dense row per trace](/blog-images/logtide-1-9-0/trace-list.png)

The stat cards are gone. On the left there are facets with counts (status, duration, service, operation), on top two small charts, and the rest of the page is traces, one line each. Drag on the volume chart to pick a time range. Drag on the latency chart to keep only the slow ones.

Clicking a row opens the trace in a side sheet, and `J` and `K` move to the next and previous trace without closing it. When you are looking for the one bad request among forty similar ones, going back and forth between list and detail is most of the work, and now it is one key.

A set of filters can be saved as a view, private or shared with the organization. The state is in the URL too, so a copied link opens the same thing on the same trace.

### A trace page that says where the time went

![A failed checkout in the new waterfall: 842 ms, p97 of 144 requests in the last hour, with the time split by service](/blog-images/logtide-1-9-0/trace-waterfall.png)

This is a failed checkout from the demo shop. It took 842 ms, and 842 ms on its own means nothing, so the header puts it next to the same operation in the hour before: p97 of 144 requests. That number is computed from exact counts.

The bar under it splits the time by service. In the waterfall the solid part of each span is its self time, meaning what is left once you take out its children. The 12 identical Redis calls are one row, and it expands on click. You can highlight the critical path, jump to the next error, search names and attributes, and zoom by dragging. Only the rows in view are drawn, so traces with thousands of spans stay usable.

The same trace can be read as a flame graph or as a table of totals. The span panel now shows events, links to other traces, the logs of that span, and the instrumentation library that produced it.

Two traces can also be compared span by span, with the duration difference on every row. The obvious use is a slow request against a normal one of the same operation.

### Analyze: one question, all the spans

![The Analyze view: p95 over time grouped by service](/blog-images/logtide-1-9-0/analyze.png)

Until now you could look at one trace, or at numbers per operation. The step in between was missing: which customer tier fails most, which route got slower on Tuesday, which version has the long tail.

Analyze groups spans by service, operation, kind, status or any attribute you send, up to two at a time. You get count, error rate, average, p50, p95 and p99, as a table or as a chart over time. There is also a heatmap of durations, where dragging a rectangle over the outliers opens exactly those spans.

It has limits, and I would rather you read them here. A group-by on an attribute covers at most 7 days, anything else at most 31. Some percentiles are approximate (on long ranges, and on some engines), and when they are, the table header says so.

### Alerts on spans

An Analyze query can become an alert rule: span count, throughput, error rate, average, p50, p95 or p99, over a window of 1 to 60 minutes. With a group-by, each group has its own state, so one rule on p95 grouped by operation covers the operations you have and the ones you add later, up to 50 groups.

Before you save, the dialog draws the measure over the last 24 hours (6 for one minute windows) with the threshold on it, and tells you how often the rule would have fired.

One thing to know: a span is stored when it ends and belongs to the window it starts in. An operation that takes longer than the window plus a minute is never seen by that rule. If you want to alert on a 10 minute job, use a 15 minute window.

### AI conversations

![The list of conversations, with turns, model calls, tokens and errors for each](/blog-images/logtide-1-9-0/conversations.png)

If you run an assistant and trace it with OpenTelemetry, each question is a trace, and a conversation is spread over many of them. Logtide now puts them back together using `gen_ai.conversation.id`. Every conversation shows its turns, model calls, tokens and errors, and opens as a chat:

![One turn of a conversation: the question, the tool that ran with its duration, and the answer](/blog-images/logtide-1-9-0/conversation-turn.png)

What was asked, which tools ran, what was answered, how long it took, what it cost in tokens. From a turn you go to its trace.

The text is there only if your SDK records it, and most do not unless you ask. Without it you still get the numbers. Keep in mind that messages are user content: the PII masking rules of the project run on them before they are stored, like on everything else.

### Keeping fewer traces, with honest numbers

A project can now keep only a share of its traces, from 0.1 to 100 percent. The decision comes from the trace id, so a trace is kept whole or dropped whole, never half.

Sampling usually breaks the counts: keep 10 percent and your dashboard says traffic dropped by 90. Here every stored span remembers how many spans it stands for, and counts and error rates are scaled back up. They are marked with a `~` wherever they appear, because an estimate should look like one. If your OpenTelemetry SDK or Collector already samples and sends its threshold, Logtide reads that too.

What it does not do is keep all the errors. A failed trace is dropped like any other. For that you need a decision after the trace is complete, and the OpenTelemetry Collector already does it well: sample there and leave Logtide at 100.

### A service map you can read

![The new service map: services as cards, callers on the left, with calls, error rate and p95](/blog-images/logtide-1-9-0/service-map.png)

Services are cards, callers on the left, each with its calls, error rate and p95. Point at one and its calls light up. It also reads only the time range you selected, which the old one did not.

---

## It Is Also a Lot Faster

A prettier page that takes 12 seconds to load is not an improvement, so before the release I loaded a lot more data than a demo has and looked at what broke. Quite a few things did.

These are reads over 30 days, with 30 million traces in one project:

| Engine | Read | Before | 1.9.0 |
| --- | --- | --- | --- |
| TimescaleDB | facets | 5.6 s | 77 ms |
| TimescaleDB | volume chart | 8.1 s | 22 ms |
| ClickHouse | trace list | 11.9 s | 0.38 s |
| ClickHouse | stats | 4.8 s | 0.23 s |
| MongoDB | stats | 77 s | 93 ms |
| MongoDB | facets | stopped at 5 minutes | 367 ms |

Read them as before and after on the same machine, not as absolute numbers: the data was in memory and the server was doing other work. The results were compared too, and they are the same. Two limits on ClickHouse: the new tables fill from the upgrade on, so long ranges get faster as history builds up, and a 30 day list sorted by duration is still slow (12.2 s before, 11.4 s now).

Searching by an attribute, like `user.id:123`, now uses an index on all three engines. A rare value over one day, on 10 million spans in TimescaleDB, went from 884 ms to 5 ms.

The worst one was not in traces at all. Opening a host in Metrics read every point of every host in the range, three times, and the page asked again every minute even if the previous answer had not arrived yet. With 27 million points stored, those reads took 11.4 seconds for a 24 hour page. They now take 23 ms.

How we got there, on three databases that each wanted a different answer, deserves its own post. It is coming.

---

## Everything Else Worth Knowing

**Deletes on compressed TimescaleDB data** could skip rows and still report success, on TimescaleDB versions before 2.29. Retention and project purges could leave old logs, spans and metrics behind. Every such statement now reaches every row. If you set an audit log retention, the first run after the upgrade may delete a large backlog: that is the fix working.

**Deleting an organization** now removes everything it stored, on every engine. On TimescaleDB it used to fail if a project had logs, and on ClickHouse and MongoDB it left the data behind.

**Four new MCP tools for traces**: `search_spans`, `aggregate_spans`, `find_slow_traces` and `compare_periods`. An agent can ask the same questions you ask in Analyze.

**Keyboard shortcuts on every page**, with the same key doing the same job everywhere. `?` lists them. Nothing that deletes has a key.

**Older LogTide SDKs**: spans from the .NET SDK up to 0.9.4 were stored with an unknown service and a duration of 0. They are read correctly now.

**`TZ` in Docker Compose** is passed to the containers (#349). Thanks to [Emanuele Iannuzzi](https://github.com/EmanueleIannuzzi) for this one.

---

## Upgrading

```bash
docker compose pull
docker compose up -d
```

This one deserves two minutes of reading first. Migrations 087 to 101 run on startup.

- **Stop every 1.8 backend and worker before starting 1.9**, and replace all the workers before you create span alerts.
- **On ClickHouse**, leave free disk for about one and a half times the size of the `traces` table.
- **On TimescaleDB older than 2.14**, one migration indexes every existing span chunk and blocks writes to spans while it runs. On a large install, upgrade TimescaleDB first.

The totals behind the faster reads are built in the background after the upgrade. Until they are ready, pages read the data as before: slower, never wrong.

---

## What's Next

I have now published this list three times, so I will not pretend to know the order:

- **UPS monitoring** through NUT and **RAID controller** health.
- **Redfish**, for servers where IPMI is the worse option.
- **Per-host thresholds**.
- **Domain expiry check** for uptime monitors (#280).
- **Horizontal scaling strategy** for the whole stack (#221).

One addition from this release: comparisons in the query language. Today you cannot write `http.response.status_code:>=500`. It has to work the same way in logs, traces and alerts, so it did not fit in this release.

Full changelog: [1.9.0 and 1.9.1](/changelog/v1-9/). The reference for everything above is in the [Traces](/docs/traces/) and [Trace sampling](/docs/trace-sampling/) docs.

If you send traces to Logtide, open your slowest one after the upgrade and tell me what you still could not find out. Open an issue, start a discussion, or drop a ⭐.

*🌊*
