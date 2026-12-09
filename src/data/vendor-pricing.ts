// Price models behind the comparison calculator on /pricing/.
//
// Plain functions with no DOM access: the page prices every vendor's default
// workload at build time and the calculator script prices the visitor's
// sliders in the browser with the same code.
//
// Every rate is the vendor's published list price, checked against its own
// pricing page in the month below. Where a vendor publishes several rates the
// model takes the cheapest one, and what it leaves out is in `caveat`, so the
// estimate errs in the vendor's favour.

import { plans } from './pricing-plans';

export const PRICES_VERIFIED = 'December 2026';

export type Slider = {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  unit: string;
};

export type Line = { label: string; amount: number; note: string };
export type Estimate = { total: number; lines: Line[] };
export type Values = Record<string, number>;
type Volume = { logs: number; traces: number; metrics: number };

export type Vendor = {
  id: string;
  name: string;
  /** Icon set name of the brand mark, when the set has one. */
  icon?: string;
  source: string;
  sliders: Slider[];
  /** What the vendor bills for the slider values. */
  price: (v: Values) => Estimate;
  /** The same workload as GB per month of each signal, the unit LogTide meters. */
  volume: (v: Values) => Volume;
  caveat: string;
};

const gb = (key: string, label: string, value = 100, max = 1000): Slider => ({ key, label, min: 10, max, step: 10, value, unit: 'GB/mo' });
const millions = (key: string, label: string, value: number, max: number): Slider => ({ key, label, min: 10, max, step: 10, value, unit: 'M' });
const users = (key: string, label: string, value = 10): Slider => ({ key, label, min: 1, max: 100, step: 1, value, unit: 'users' });

const over = (amount: number, included: number) => Math.max(0, amount - included);
const charged = (lines: Line[]): Estimate => {
  const kept = lines.filter((line) => line.amount !== 0 || line.note === 'included');
  return { total: kept.reduce((sum, line) => sum + line.amount, 0), lines: kept };
};

// Size assumptions for vendors that bill per item instead of per GB.
const GB_PER_MILLION_RECORDS = 1; // about 1 KB per span or log record
const GB_PER_MILLION_POINTS = 0.1; // about 0.1 KB per metric data point
const GB_PER_APM_HOST = 25; // about 10 spans a second per traced host
const GB_PER_1K_SERIES = 4.32; // one point a minute for a month, 0.1 KB each

export const vendors: Vendor[] = [
  {
    id: 'datadog',
    name: 'Datadog',
    icon: 'simple-icons:datadog',
    source: 'https://www.datadoghq.com/pricing/',
    sliders: [
      { key: 'hosts', label: 'Infrastructure hosts', min: 5, max: 200, step: 5, value: 15, unit: 'hosts' },
      { key: 'apmHosts', label: 'APM hosts', min: 0, max: 15, step: 1, value: 5, unit: 'hosts' },
      gb('logs', 'Log volume'),
    ],
    price: (v) =>
      charged([
        { label: 'Infrastructure Pro', amount: v.hosts * 15, note: `${v.hosts} hosts × $15` },
        { label: 'APM', amount: v.apmHosts * 31, note: `${v.apmHosts} hosts × $31` },
        { label: 'Log ingestion', amount: v.logs * 0.1, note: `${v.logs} GB × $0.10` },
        { label: 'Log indexing', amount: v.logs * 0.15 * 1.7, note: '15% of events indexed, $1.70 per million' },
      ]),
    volume: (v) => ({ logs: v.logs, traces: v.apmHosts * GB_PER_APM_HOST, metrics: 0 }),
    caveat:
      'Datadog at its annual-billing rates, the lowest it publishes: $15 per infrastructure host, $31 per APM host, $0.10 per GB of logs ingested and $1.70 per million log events indexed for 15 days, assuming 1 KB per event and 15% of events indexed. Trace volume is estimated at 25 GB per APM host a month.',
  },
  {
    id: 'grafana',
    name: 'Grafana Cloud',
    icon: 'simple-icons:grafana',
    source: 'https://grafana.com/pricing/',
    sliders: [
      { key: 'series', label: 'Active metric series', min: 10, max: 500, step: 10, value: 20, unit: 'k series' },
      gb('logs', 'Log volume'),
      gb('traces', 'Trace volume'),
      users('team', 'Team size'),
    ],
    price: (v) => {
      const perSignal = (amount: number) => amount * 0.05 + over(amount, 50) * 0.4;
      return charged([
        { label: 'Platform fee', amount: 19, note: 'Pro plan' },
        { label: 'Metrics', amount: over(v.series, 10) * 6.5, note: `${v.series}k series, 10k included, $6.50 per 1k` },
        { label: 'Logs', amount: perSignal(v.logs), note: `${v.logs} GB, 50 GB written free` },
        { label: 'Traces', amount: perSignal(v.traces), note: `${v.traces} GB, 50 GB written free` },
        { label: 'Users', amount: over(v.team, 3) * 8, note: `${v.team} users × $8, 3 included` },
      ]);
    },
    volume: (v) => ({ logs: v.logs, traces: v.traces, metrics: v.series * GB_PER_1K_SERIES }),
    caveat:
      'Grafana Cloud Pro, pay as you go: $19 platform fee, $6.50 per 1k active series past 10k, logs and traces at $0.05 per GB processed plus $0.40 per GB written past 50 GB each, $8 per active user past three. Retention beyond 30 days is not modelled. 1k active series count as 4.32 GB a month for LogTide.',
  },
  {
    id: 'new-relic',
    name: 'New Relic',
    icon: 'simple-icons:newrelic',
    source: 'https://newrelic.com/pricing',
    sliders: [users('team', 'Full platform users', 3), { key: 'data', label: 'Total data volume', min: 50, max: 1000, step: 50, value: 300, unit: 'GB/mo' }],
    price: (v) => {
      const standard = v.team <= 5;
      return charged([
        {
          label: 'Full platform users',
          amount: standard ? 10 + (v.team - 1) * 99 : v.team * 349,
          note: standard ? `Standard: $10 + ${v.team - 1} × $99` : `Pro: ${v.team} × $349, annual commitment`,
        },
        { label: 'Data ingest', amount: over(v.data, 100) * 0.4, note: `${v.data} GB, 100 GB free, $0.40 per GB` },
      ]);
    },
    volume: (v) => ({ logs: v.data, traces: 0, metrics: 0 }),
    caveat:
      'New Relic on Standard up to five full platform users ($10 for the first, $99 for each one after) and on Pro above five ($349 per user a month with an annual commitment), with original data ingest at $0.40 per GB past 100 GB free.',
  },
  {
    id: 'dash0',
    name: 'Dash0',
    icon: 'simple-icons:dash0',
    source: 'https://www.dash0.com/pricing',
    sliders: [
      millions('spans', 'Spans / mo', 100, 500),
      millions('logs', 'Log records / mo', 100, 500),
      millions('points', 'Metric data points / mo', 500, 2000),
    ],
    price: (v) =>
      charged([
        { label: 'Spans', amount: v.spans * 0.6, note: `${v.spans}M × $0.60` },
        { label: 'Logs', amount: v.logs * 0.6, note: `${v.logs}M × $0.60` },
        { label: 'Metrics', amount: v.points * 0.2, note: `${v.points}M × $0.20` },
      ]),
    volume: (v) => ({
      logs: v.logs * GB_PER_MILLION_RECORDS,
      traces: v.spans * GB_PER_MILLION_RECORDS,
      metrics: v.points * GB_PER_MILLION_POINTS,
    }),
    caveat:
      'Dash0 bills per item, ingestion plus storage at its default retention: $0.60 per million spans or log records (30 days), $0.20 per million metric data points (13 months). For LogTide a span or log record counts as 1 KB and a metric data point as 0.1 KB; your ratio depends on attribute sizes.',
  },
  {
    id: 'signoz',
    icon: 'signoz',
    name: 'SigNoz',
    source: 'https://signoz.io/pricing/',
    sliders: [gb('logs', 'Log volume'), gb('traces', 'Trace volume'), millions('samples', 'Metric samples / mo', 500, 2000)],
    price: (v) => {
      const usage = (v.logs + v.traces) * 0.3 + v.samples * 0.1;
      return charged([
        { label: 'Teams plan', amount: 49, note: 'base fee' },
        { label: 'Logs', amount: v.logs * 0.3, note: `${v.logs} GB × $0.30` },
        { label: 'Traces', amount: v.traces * 0.3, note: `${v.traces} GB × $0.30` },
        { label: 'Metrics', amount: v.samples * 0.1, note: `${v.samples}M samples × $0.10` },
        { label: 'Included usage', amount: -Math.min(49, usage), note: '$49 of usage comes with the base fee' },
      ]);
    },
    volume: (v) => ({ logs: v.logs, traces: v.traces, metrics: v.samples * GB_PER_MILLION_POINTS }),
    caveat:
      'SigNoz Cloud Teams at its default retention: $49 a month with $49 of usage included, logs and traces at $0.30 per GB kept 15 days, metrics at $0.10 per million samples kept one month. Thirty days of logs and traces cost $0.40 per GB and are not modelled.',
  },
  {
    id: 'openobserve',
    icon: 'openobserve',
    name: 'OpenObserve',
    source: 'https://openobserve.ai/pricing/',
    sliders: [gb('logs', 'Log volume'), gb('traces', 'Trace volume'), gb('metrics', 'Metric volume')],
    price: (v) =>
      charged([
        { label: 'Logs', amount: v.logs * 0.5, note: `${v.logs} GB × $0.50` },
        { label: 'Traces', amount: v.traces * 0.5, note: `${v.traces} GB × $0.50` },
        { label: 'Metrics', amount: v.metrics * 0.5, note: `${v.metrics} GB × $0.50` },
      ]),
    volume: (v) => ({ logs: v.logs, traces: v.traces, metrics: v.metrics }),
    caveat:
      'OpenObserve Cloud at $0.50 per GB ingested, its headline rate, which already includes the discount for an annual commitment. Query fees ($0.01 per GB scanned) and retention beyond 30 days are not modelled.',
  },
  {
    id: 'maple',
    icon: 'maple',
    name: 'Maple',
    source: 'https://maple.dev/pricing',
    sliders: [gb('logs', 'Log volume', 50), gb('traces', 'Trace volume', 30), gb('metrics', 'Metric volume', 20)],
    price: (v) => {
      // 100 GB of each signal is included, separately. A month of ingest kept
      // for its default retention is that many GB-months stored; what goes
      // past the included GB-months is billed too.
      const daysPerMonth = 365.25 / 12;
      const overage = over(v.logs, 100) + over(v.traces, 100) + over(v.metrics, 100);
      const stored =
        over((v.logs * 30) / daysPerMonth, 100) + over((v.traces * 30) / daysPerMonth, 100) + over((v.metrics * 90) / daysPerMonth, 300);
      return charged([
        { label: 'Startup plan', amount: 39, note: '100 GB of each signal included' },
        { label: 'Overage', amount: overage * 0.15, note: `${Math.round(overage)} GB over × $0.15` },
        { label: 'Storage', amount: stored * 0.15, note: `${Math.round(stored)} GB-month past the included × $0.15` },
        { label: 'Team seats', amount: 0, note: 'included' },
      ]);
    },
    volume: (v) => ({ logs: v.logs, traces: v.traces, metrics: v.metrics }),
    caveat:
      'Maple on the Startup plan: $39 a month with 100 GB each of logs, traces and metrics, then $0.15 per GB per signal, plus $0.15 per GB-month stored past what the plan includes at the default retention (30 days for logs and traces, 90 for metrics).',
  },
];

export const defaults = (vendor: Vendor): Values => Object.fromEntries(vendor.sliders.map((s) => [s.key, s.value]));

// LogTide Cloud: fixed plans on one combined quota, no overage, no seats.
const tiers = plans.map((plan) => ({
  name: plan.name,
  monthly: plan.monthly,
  quotaGb: plan.quotaGb,
  retention: `${plan.retentionDays}-day retention`,
}));
export const LARGEST_QUOTA_GB = tiers[tiers.length - 1].quotaGb;

export type LogtideEstimate = Estimate & { plan: string | null; totalGb: number };

/** The smallest LogTide Cloud plan whose quota holds the workload, or no plan when none does. */
export function priceLogtide(volume: Volume): LogtideEstimate {
  const totalGb = Math.round(volume.logs + volume.traces + volume.metrics);
  const tier = tiers.find((t) => totalGb <= t.quotaGb);
  if (!tier) return { plan: null, total: 0, totalGb, lines: [] };
  return {
    plan: tier.name,
    total: tier.monthly,
    totalGb,
    lines: [
      { label: `${tier.name} plan`, amount: tier.monthly, note: `${totalGb} of ${tier.quotaGb} GB used, ${tier.retention}` },
      { label: 'Overage', amount: 0, note: 'included' },
      { label: 'SIEM', amount: 0, note: 'included' },
      { label: 'Users', amount: 0, note: 'included' },
    ],
  };
}

export const money = (amount: number) => `${amount < 0 ? '−' : ''}$${Math.round(Math.abs(amount)).toLocaleString('en-US')}`;

export const sliderText = (slider: Slider, value: number) =>
  slider.unit === 'GB/mo' && value >= 1000 ? `${value / 1000} TB/mo` : `${value.toLocaleString('en-US')} ${slider.unit}`;
