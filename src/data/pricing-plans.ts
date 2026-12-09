// Cloud plans shown on /pricing/ and in its Open Graph image. Numbers mirror
// the cloud plan catalog; prices are in EUR, excluding VAT.

export const signup = 'https://app.logtide.dev/register';

/** "€30", "€1,000", "€83.33": en-US grouping, decimals only when needed. */
export function formatEur(n: number): string {
  const options = Number.isInteger(n) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return '€' + n.toLocaleString('en-US', options);
}

export interface Plan {
  name: string;
  tagline: string;
  /** Monthly price display, "€30". */
  price: string;
  priceNote: string;
  /** Display line for annual billing, null on the free plan. */
  annual: string | null;
  /** Combined GB per month for logs, traces and metrics. */
  quotaGb: number;
  retentionDays: number;
  /** Metric datapoints per month, in millions. */
  datapointsMillions: number;
  /** Monthly price in EUR when billed monthly. */
  monthly: number;
  /** Per-month equivalent when billed annually (annualTotal / 12). */
  annualMonthly: number;
  /** Yearly price in EUR: ten months of the monthly price. */
  annualTotal: number;
  trial?: string;
  cta: { label: string; href: string };
  highlight: boolean;
  /** Card bullets. */
  limits: string[];
  sso: boolean;
}

function paid(monthly: number) {
  const annualTotal = monthly * 10;
  const annualMonthly = Math.round((annualTotal / 12) * 100) / 100;
  return {
    price: formatEur(monthly),
    priceNote: '/month',
    annual: `${formatEur(annualMonthly)}/month billed annually (${formatEur(annualTotal)}/year)`,
    monthly,
    annualMonthly,
    annualTotal,
  };
}

export const plans: Plan[] = [
  {
    name: 'Free',
    tagline: 'For side projects and trying LogTide Cloud.',
    price: formatEur(0),
    priceNote: 'forever',
    annual: null,
    quotaGb: 10,
    retentionDays: 7,
    datapointsMillions: 20,
    monthly: 0,
    annualMonthly: 0,
    annualTotal: 0,
    cta: { label: 'Start for free', href: signup },
    highlight: false,
    limits: [
      '10 GB / month of logs, traces and metrics',
      '20 million metric datapoints / month',
      '7-day retention',
      '2 projects and 3 team members',
      '10 uptime monitors and 1 status page',
      'SIEM with Sigma detection, 25 active rules',
    ],
    sso: false,
  },
  {
    name: 'Pro',
    tagline: 'For teams running production workloads.',
    ...paid(30),
    quotaGb: 100,
    retentionDays: 30,
    datapointsMillions: 250,
    trial: '14-day free trial, card required',
    cta: { label: 'Start with Pro', href: signup },
    highlight: true,
    limits: [
      '100 GB / month of logs, traces and metrics',
      '250 million metric datapoints / month',
      '30-day retention',
      'Unlimited projects and team members',
      '25 uptime monitors with 1-minute checks',
      '5 status pages',
      'Session tracking, web vitals and 500 active Sigma rules',
    ],
    sso: false,
  },
  {
    name: 'Pro Plus',
    tagline: 'For teams that need 90-day retention and more headroom.',
    ...paid(100),
    quotaGb: 400,
    retentionDays: 90,
    datapointsMillions: 1000,
    cta: { label: 'Start with Pro Plus', href: signup },
    highlight: false,
    limits: [
      '400 GB / month of logs, traces and metrics',
      '1 billion metric datapoints / month',
      '90-day retention',
      'Unlimited projects and team members',
      '100 uptime monitors with 30-second checks',
      'Unlimited status pages and Sigma rules',
      '365-day audit log',
    ],
    sso: true,
  },
];

/** The fourth card: no price, it goes to the contact page. */
export const customPlan = {
  name: 'Custom',
  tagline: 'For volumes and retention beyond Pro Plus.',
  cta: { label: 'Talk to us', href: '/contact/' },
  limits: [
    'More than 400 GB / month',
    'Retention beyond 180 days',
    'Limits tailored to your workload',
    'Everything in Pro Plus',
  ],
};

/** GB pack facts shared by the plans page and the comparison calculator. */
export const addons = {
  gbPack: { gb: 50, datapointsMillions: 100, monthly: 15, max: 20 },
};

/** Paid add-ons, billed with the subscription on Pro and Pro Plus. */
export const addOns = [
  {
    name: 'GB pack',
    description: '50 GB more data and 100 million more metric datapoints per month. Add up to 20 packs.',
    monthly: addons.gbPack.monthly,
    annualTotal: 150,
    unit: 'per pack',
  },
  {
    name: 'Extended retention on Pro',
    description: 'Keep data for 90 days instead of 30.',
    monthly: 20,
    annualTotal: 200,
    unit: '',
  },
  {
    name: 'Extended retention on Pro Plus',
    description: 'Keep data for 180 days instead of 90.',
    monthly: 50,
    annualTotal: 500,
    unit: '',
  },
];
