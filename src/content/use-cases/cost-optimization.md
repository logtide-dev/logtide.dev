---
title: "Logging Cost Optimization"
description: "Compare per-GB logging list prices with self-hosted LogTide or fixed-price LogTide Cloud, and how to size and migrate."
category: "cost"
difficulty: "medium"
icon: "lucide:wallet"
industries:
  - "SaaS"
  - "Startup"
  - "Enterprise"
  - "DevOps"
highlights:
  - "Fixed monthly price"
  - "No per-GB fees self-hosted"
  - "No per-user fees"
  - "Self-host or EU cloud"
relatedIntegrations:
  - "docker"
  - "kubernetes"
relatedUseCases:
  - "gdpr-compliance"
  - "security-monitoring"
keywords:
  - "datadog alternative"
  - "splunk alternative"
  - "logging cost reduction"
  - "self-hosted observability"
  - "cheap log management"
  - "open source SIEM"
faqs:
  - question: "How does LogTide reduce log management costs?"
    answer: "Self-hosted LogTide has no per-GB or per-user fees: you pay only for the servers and disks you run it on. LogTide Cloud has a fixed monthly price instead: Pro is €30/month for 100 GB (about €0.30/GB) with no overage fees. How much you save depends on your volume and on what you spend on servers and operations."
  - question: "What does LogTide Cloud cost compared with per-GB pricing?"
    answer: "Free is €0 for 10 GB per month with 7-day retention. Pro is €30/month for 100 GB with 30-day retention, and Pro Plus is €100/month for 400 GB with 90-day retention. The quota is combined across logs, traces and metrics, there are no overage fees, and detection and SIEM are included on every plan. Above 400 GB there is a custom plan, or you can self-host."
  - question: "Does switching to LogTide mean losing SIEM or alerting features?"
    answer: "No. LogTide includes Sigma detection rules, MITRE ATT&CK mapping, alerting and incident management on every plan and when self-hosted, with no add-on to buy."
  - question: "How long does it take to migrate from Datadog or Splunk to LogTide?"
    answer: "LogTide deploys from one Docker Compose file, and most teams run both platforms in parallel for a week or two, validate the data, then cut over. Initial setup of a self-hosted instance takes about an hour or two."
---

Log management costs grow with volume on most hosted platforms. This guide compares per-GB list prices with self-hosted LogTide and LogTide Cloud, and walks through sizing and migration.

## The SaaS Logging Cost Problem

### How SaaS Pricing Works

Most hosted logging platforms charge by data volume. List prices, checked November 2026:

| Platform | List price |
|----------|-----------|
| Datadog | $0.10/GB ingested + $1.70 per million indexed events |
| New Relic | $0.40/GB past 100 GB free per month |
| Grafana Cloud | $0.05/GB processed + $0.40/GB written past 50 GB |
| Dash0 | $0.60 per million logs/spans |
| SigNoz Cloud | $0.30/GB |
| OpenObserve | $0.50/GB |
| Splunk | No published list price |

Units differ between vendors, so the rows are not directly comparable. Volume discounts, contracts and add-ons change the real number.

### The Hidden Costs

Volume-based pricing creates perverse incentives:

```typescript
// BAD: Engineers stop logging to save money
if (process.env.NODE_ENV === 'production') {
  // "We can't afford to log debug data"
  logger.setLevel('error');
}

// BAD: Sampling reduces visibility
const SAMPLE_RATE = 0.01; // Only log 1% of requests
if (Math.random() < SAMPLE_RATE) {
  logger.info('Request processed', metadata);
}
```

**Consequences of under-logging:**
- Missed bugs that only appear in specific conditions
- Security incidents detected days late
- Longer MTTR (Mean Time to Resolution) during outages
- Compliance gaps (audit trails with holes)

## The LogTide Approach: Two Ways to Pay Less Per Log

The same code runs in both options.

**Self-hosted (free):** one Docker Compose file starts five containers (PostgreSQL with TimescaleDB, Redis, backend, worker, frontend). You pay for the servers and disks, not per GB. Retention is limited only by your disk, and users are unlimited. Storage engines are TimescaleDB (default), ClickHouse and MongoDB.

**LogTide Cloud (fixed price):** hosted in the EU (Hetzner, Helsinki, Finland) and operated by Solture S.R.L. (Italy). Plans are listed on the [pricing page](/pricing/).

| Plan | Price | Quota | Retention |
|------|-------|-------|-----------|
| Free | €0 | 10 GB/month | 7 days |
| Pro | €30/month (€300 billed annually) | 100 GB | 30 days |
| Pro Plus | €100/month (€1,000 billed annually) | 400 GB | 90 days |

The quota is combined across logs, traces and metrics. There are no overage fees, Free includes 3 team members and the paid plans have unlimited members, and detection and SIEM are included on every plan. Above 400 GB, ask for a custom plan or self-host.

### What You Get With LogTide

- **No per-user fees** on either option
- **Built-in SIEM** with Sigma detection rules
- **Incident management** and **MITRE ATT&CK mapping**
- **Full-text search** across all logs
- **Real-time streaming** via SSE
- **OpenTelemetry** native support (OTLP), plus Vector, Syslog and an HTTP API
- **SDKs** for Node.js, Browser, Python, Go, Ruby, PHP, Java/Kotlin and .NET

## Implementation: Migrating to Save Costs

### 1. Calculate Your Current Spend

Before migrating, understand your baseline:

```bash
# If using Datadog, check your billing
# Settings → Organization → Billing

# If using Splunk, check license usage
# Settings → Licensing → Usage Report

# Estimate daily volume from your current platform
# This is the number you'll use to size LogTide
```

### 2. Pick Cloud or Self-Hosted

If your volume fits in a Cloud plan, the fixed price is the simplest start. If it is larger, or the data must stay on your own servers, self-host. Size servers and disks from your daily volume and retention, and measure before you commit.

### 3. Deploy LogTide

```bash
# Clone and configure
git clone https://github.com/logtide-dev/logtide.git
cd logtide/docker

cp .env.example .env
# Edit .env with your settings

# Start
docker compose up -d

# Verify
curl http://localhost:8080/health
```

### 4. Migrate Gradually

Run both platforms in parallel during migration:

```typescript
import { LogTideClient } from '@logtide/sdk-node';

const logtide = new LogTideClient({
  apiUrl: process.env.LOGTIDE_API_URL!,
  apiKey: process.env.LOGTIDE_API_KEY!,
});

// Dual-write during migration
function log(level: string, message: string, meta?: object) {
  // Keep sending to existing platform
  existingLogger[level](message, meta);

  // Also send to LogTide
  logtide[level]('my-service', message, meta);
}
```

### 5. Validate and Cut Over

After 1-2 weeks of parallel operation:

1. Compare log counts between platforms
2. Verify search results match
3. Test alert rules in LogTide
4. Confirm team is comfortable with LogTide UI
5. Switch off the old platform
6. Cancel SaaS subscription

## When LogTide Isn't the Right Choice

**LogTide might not fit if:**
- You need continuous profiling, RUM, synthetics or a full APM suite, which LogTide does not have
- You have no capacity to run infrastructure and your volume is above the Cloud plans
- You need 100+ pre-built integrations with cloud services
- Compliance requires a SOC2-certified SaaS vendor

**LogTide is a good fit if:**
- Logging costs are a significant budget concern
- You want to decide where your data lives (self-hosted, or EU-hosted on Cloud)
- You need SIEM capabilities without extra cost
- You want to log everything without watching a per-GB meter

## Cost Optimization Checklist

- [ ] **Audit Current Costs**
    - [ ] Document monthly logging spend
    - [ ] Calculate cost per GB
    - [ ] Identify hidden costs (users, retention, SIEM add-ons)

- [ ] **Choose a Deployment**
    - [ ] Measure daily log volume
    - [ ] Compare Cloud plans with self-hosting
    - [ ] Estimate monthly infrastructure cost if self-hosting
    - [ ] Calculate projected savings

- [ ] **Migration Plan**
    - [ ] Set up LogTide instance or Cloud project
    - [ ] Configure SDK/log forwarding
    - [ ] Run parallel for 1-2 weeks
    - [ ] Validate data consistency
    - [ ] Cut over and cancel SaaS

- [ ] **Ongoing Optimization**
    - [ ] Monitor storage usage or Cloud quota
    - [ ] Configure retention policies
    - [ ] Right-size infrastructure quarterly

## Common Pitfalls

### 1. "Self-hosted is too much work"

LogTide starts from one Docker Compose file. If you can run PostgreSQL, you can run LogTide. If you would rather not operate it, LogTide Cloud is hosted for you.

**Reality:** Ongoing maintenance for a self-hosted instance is backups, updates and disk capacity.

### 2. "We'll lose features"

LogTide includes SIEM, alerting and incident management in every plan and when self-hosted.

### 3. "The migration is risky"

Run both platforms in parallel during migration, so you can compare before you cut over.

## Next Steps

- [Pricing](/pricing/) - LogTide Cloud plans
- [Docker Deployment](/integrations/docker/) - Deployment guide
- [Kubernetes Integration](/integrations/kubernetes/) - K8s deployment
- [Security Monitoring](/use-cases/security-monitoring/) - Built-in SIEM features
- [GDPR Compliance](/use-cases/gdpr-compliance/) - Data privacy benefits

---

**Ready to cut your logging costs?**

- [Deploy LogTide](https://github.com/logtide-dev/logtide) - Free, open-source
- [Join GitHub Discussions](https://github.com/logtide-dev/logtide/discussions) - Ask migration questions
