// The six security facts shown on the home page and on /security/.

export interface SecurityPoint {
  label: string;
  title: string;
  short: string;
}

export const securityPoints: SecurityPoint[] = [
  {
    label: 'audit',
    title: 'Audit logs',
    short:
      'Configuration changes, member changes and data access in your organization are recorded, and owners and admins can review and export them.',
  },
  {
    label: 'access',
    title: 'Scoped credentials',
    short:
      'API key allowlists accept CIDR ranges. Access tokens are limited to the projects and data kinds you choose, read-only by default.',
  },
  {
    label: 'integrity',
    title: 'No edit or delete API for logs',
    short:
      'Ingestion and query APIs offer no way to edit or delete individual log records. Logs are removed only by the retention policy.',
  },
  {
    label: 'residency',
    title: 'Hosted in the EU, or on your servers',
    short: 'LogTide Cloud runs on Hetzner in Helsinki, Finland, operated by Solture S.R.L. (Italy). Self-hosted, your data never leaves your infrastructure.',
  },
  {
    label: 'open source',
    title: 'Read every line',
    short: 'The same AGPLv3 code runs in our cloud and on your hardware, so you can audit what handles your logs.',
  },
  {
    label: 'compliance',
    title: 'ISO 9001 and ISO 27001 in progress',
    short: 'Both certifications are under way. A DPA is available today.',
  },
];
