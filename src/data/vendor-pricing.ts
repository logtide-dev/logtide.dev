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

import { plans, addons, formatEur } from './pricing-plans';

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

/** `usage` marks a line that only states how much of a quota is used: it has no amount to show. */
export type Line = { label: string; amount: number; note: string; usage?: boolean };
export type Estimate = { total: number; lines: Line[] };
export type Values = Record<string, number>;
/** Metric datapoints are left out when a vendor has no metrics count to convert. */
type Volume = { logs: number; traces: number; metrics: number; datapointsMillions?: number };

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
// Grafana counts active series, LogTide counts datapoints. One sample per
// series every 60 seconds: 1,000 series x 43,200 minutes a month = 43.2 million.
const MILLION_DATAPOINTS_PER_1K_SERIES = 43.2;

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
    volume: (v) => ({
      logs: v.logs,
      traces: v.traces,
      metrics: v.series * GB_PER_1K_SERIES,
      datapointsMillions: v.series * MILLION_DATAPOINTS_PER_1K_SERIES,
    }),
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
      datapointsMillions: v.points,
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
    volume: (v) => ({ logs: v.logs, traces: v.traces, metrics: v.samples * GB_PER_MILLION_POINTS, datapointsMillions: v.samples }),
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

// LogTide Cloud: fixed plans on one combined GB quota and a datapoint cap, no
// overage, no seats. Amounts here are EUR; vendor amounts are USD.
const tiers = plans.map((plan) => ({
  name: plan.name,
  monthly: plan.monthly,
  quotaGb: plan.quotaGb,
  datapointsMillions: plan.datapointsMillions,
  retention: `${plan.retentionDays}-day retention`,
}));
const topTier = tiers[tiers.length - 1];
const pack = addons.gbPack;
/** Rounds datapoints up to whole millions, ignoring float noise (90k series x 43.2 is 3,888, not 3,888.0000000000005). */
const ceilMillions = (n: number) => Math.ceil(Math.round(n * 1e6) / 1e6);

/** What the largest plan holds with the most GB packs it allows. */
const MAX_QUOTA_GB = topTier.quotaGb + pack.max * pack.gb;
const MAX_DATAPOINTS_MILLIONS = topTier.datapointsMillions + pack.max * pack.datapointsMillions;

export type LogtideEstimate = Estimate & { plan: string | null; totalGb: number; datapointsMillions?: number; packs: number };

/**
 * The smallest LogTide Cloud plan whose GB quota and datapoint cap hold the
 * workload. Past the largest plan, GB packs (50 GB and 100 M datapoints each,
 * up to the maximum) are added to it; past that there is no plan.
 */
export function priceLogtide(volume: Volume): LogtideEstimate {
  const totalGb = Math.round(volume.logs + volume.traces + volume.metrics);
  const points = volume.datapointsMillions;
  const fits = (quotaGb: number, cap: number) => totalGb <= quotaGb && (points === undefined || points <= cap);

  let tier = tiers.find((t) => fits(t.quotaGb, t.datapointsMillions));
  let packs = 0;
  if (!tier) {
    packs = Math.max(
      Math.ceil((totalGb - topTier.quotaGb) / pack.gb),
      points === undefined ? 0 : ceilMillions((points - topTier.datapointsMillions) / pack.datapointsMillions),
    );
    if (packs > pack.max) return { plan: null, total: 0, totalGb, datapointsMillions: points, packs: 0, lines: [] };
    tier = topTier;
  }

  const quotaGb = tier.quotaGb + packs * pack.gb;
  const cap = tier.datapointsMillions + packs * pack.datapointsMillions;
  const lines: Line[] = [
    { label: `${tier.name} plan`, amount: tier.monthly, note: packs > 0 ? `${tier.quotaGb} GB, ${tier.retention}` : `${totalGb} of ${tier.quotaGb} GB used, ${tier.retention}` },
  ];
  if (packs > 0) {
    lines.push({
      label: 'GB packs',
      amount: packs * pack.monthly,
      note: `${packs} ${packs === 1 ? 'pack' : 'packs'} × ${formatEur(pack.monthly)}, ${pack.gb} GB and ${pack.datapointsMillions} M datapoints each`,
    });
    lines.push({ label: 'Data', amount: 0, note: `${totalGb} of ${quotaGb} GB used`, usage: true });
  }
  if (points !== undefined) {
    lines.push({ label: 'Metric datapoints', amount: 0, note: `${ceilMillions(points).toLocaleString('en-US')} M of ${cap.toLocaleString('en-US')} M`, usage: true });
  }
  lines.push({ label: 'Overage', amount: 0, note: 'included' }, { label: 'SIEM', amount: 0, note: 'included' }, { label: 'Users', amount: 0, note: 'included' });

  return {
    plan: packs > 0 ? `${tier.name} + ${packs} ${packs === 1 ? 'pack' : 'packs'}` : tier.name,
    total: tier.monthly + packs * pack.monthly,
    totalGb,
    datapointsMillions: points,
    packs,
    lines,
  };
}

const num = (n: number) => n.toLocaleString('en-US');

/** The amount cell of a line, or null when the line has none. */
export const lineAmount = (line: Line, currency: Currency): string | null => (line.usage ? null : line.amount === 0 ? 'Included' : money(line.amount, currency));

/** Why no plan holds the workload: GB, datapoints, or both, against the maximums of the largest plan with all its packs. */
export function customWorkload(ours: LogtideEstimate): Line {
  const gbOver = ours.totalGb > MAX_QUOTA_GB;
  const pointsOver = ours.datapointsMillions !== undefined && ours.datapointsMillions > MAX_DATAPOINTS_MILLIONS;
  const used = [
    gbOver && `${num(ours.totalGb)} GB`,
    pointsOver && `${num(ceilMillions(ours.datapointsMillions!))} million metric datapoints`,
  ].filter(Boolean).join(' and ');
  const limit = [gbOver && `${num(MAX_QUOTA_GB)} GB`, pointsOver && `${num(MAX_DATAPOINTS_MILLIONS)} million`].filter(Boolean).join(' and ');
  return { label: 'Workload', amount: 0, note: `${used} a month, above the ${limit} of ${topTier.name} with ${pack.max} packs`, usage: true };
}

export const customHeadline = `Past ${topTier.name} with ${pack.max} packs, the plan is yours to shape.`;

export type Currency = 'USD' | 'EUR';

/** Whole-unit amounts: vendors bill in USD, LogTide in EUR. */
export const money = (amount: number, currency: Currency = 'USD') =>
  `${amount < 0 ? '−' : ''}${currency === 'EUR' ? '€' : '$'}${Math.round(Math.abs(amount)).toLocaleString('en-US')}`;

/** The side-by-side statement; the two bills are never subtracted because the currencies differ. */
export function sideBySide(vendorName: string, theirs: Estimate, ours: LogtideEstimate) {
  return {
    headline: `LogTide ${ours.plan}: ${money(ours.total, 'EUR')} a month.`,
    sub: `${vendorName}: ${money(theirs.total, 'USD')} a month. Prices are in each vendor's own currency and are not converted.`,
  };
}

export const sliderText = (slider: Slider, value: number) =>
  slider.unit === 'GB/mo' && value >= 1000 ? `${value / 1000} TB/mo` : `${value.toLocaleString('en-US')} ${slider.unit}`;
