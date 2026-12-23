// Full plan comparison table of /pricing/, in customer wording.
// Rows that are unlimited on every plan are left out: logs, traces and metrics
// share one volume, which is stated in the Data group.

export interface ComparisonRow {
  label: string;
  free: string;
  pro: string;
  proPlus: string;
}

export interface ComparisonGroup {
  title: string;
  rows: ComparisonRow[];
}

const U = 'Unlimited';
const NO = 'Not included';
const YES = 'Included';

export const comparisonGroups: ComparisonGroup[] = [
  {
    title: 'Data',
    rows: [
      { label: 'Data per month (logs, traces and metrics share one volume)', free: '10 GB', pro: '100 GB', proPlus: '400 GB' },
      { label: 'Metric datapoints per month', free: '20 million', pro: '250 million', proPlus: '1 billion' },
      { label: 'Data retention', free: '7 days', pro: '30 days', proPlus: '90 days' },
      { label: 'Margin over the quota before ingestion pauses', free: 'None', pro: '10%', proPlus: '10%' },
      { label: 'GB packs', free: NO, pro: 'Up to 20', proPlus: 'Up to 20' },
      { label: 'Extended retention', free: NO, pro: 'Up to 90 days', proPlus: 'Up to 180 days' },
    ],
  },
  {
    title: 'Team and access',
    rows: [
      { label: 'Team members', free: '3', pro: U, proPlus: U },
      { label: 'Projects', free: '2', pro: U, proPlus: U },
      { label: 'API keys', free: '5', pro: U, proPlus: U },
      { label: 'Access tokens', free: '2', pro: U, proPlus: U },
      { label: 'Single sign-on (OIDC)', free: NO, pro: NO, proPlus: YES },
      { label: 'SCIM user provisioning', free: NO, pro: NO, proPlus: YES },
      { label: 'Audit log retention', free: '7 days', pro: '30 days', proPlus: '365 days' },
    ],
  },
  {
    title: 'Monitoring and alerts',
    rows: [
      { label: 'Alert rules', free: '5', pro: U, proPlus: U },
      { label: 'Notification destinations', free: '3', pro: U, proPlus: U },
      { label: 'Uptime monitors', free: '10', pro: '25', proPlus: '100' },
      { label: 'Fastest check interval', free: '5 minutes', pro: '1 minute', proPlus: '30 seconds' },
      { label: 'Status pages', free: '1', pro: '5', proPlus: U },
      { label: 'Status page subscribers', free: '50', pro: '1,000', proPlus: '10,000' },
      { label: 'Digest email recipients', free: '3', pro: '25', proPlus: U },
      { label: 'Monitored hosts', free: '3', pro: '25', proPlus: '100' },
    ],
  },
  {
    title: 'Analysis',
    rows: [
      { label: 'Error tracking', free: YES, pro: YES, proPlus: YES },
      { label: 'Source maps', free: '100', pro: '2,000', proPlus: '10,000' },
      { label: 'Session tracking', free: NO, pro: YES, proPlus: YES },
      { label: 'Web vitals', free: NO, pro: YES, proPlus: YES },
      { label: 'Custom dashboards', free: '5', pro: '20', proPlus: U },
      { label: 'Saved searches', free: '5', pro: U, proPlus: U },
    ],
  },
  {
    title: 'Processing and security',
    rows: [
      { label: 'Log pipelines', free: '1', pro: '10', proPlus: U },
      { label: 'Log receivers', free: '1', pro: '10', proPlus: U },
      { label: 'Custom PII masking rules', free: '3', pro: U, proPlus: U },
      { label: 'Custom correlation patterns', free: '2', pro: U, proPlus: U },
      { label: 'Active Sigma detection rules', free: '25', pro: '500', proPlus: U },
      { label: 'Exceptions per Sigma rule', free: '3', pro: U, proPlus: U },
    ],
  },
];
