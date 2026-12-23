// Public roadmap shown on /roadmap/. No dates: a version ships when it is ready.
// Everything is part of the open source core unless an item sets `cloud`.

export interface RoadmapItem {
  area: string;
  title: string;
  text: string;
  cloud?: boolean;
}

export interface RoadmapRelease {
  id: string;
  tide: string;
  version: string;
  status: 'in-progress' | 'planned';
  title: string;
  summary: string;
  items: RoadmapItem[];
}

export interface RoadmapTheme {
  title: string;
  summary: string;
  items: { text: string; cloud?: boolean }[];
}

export const roadmapUpdated = 'December 2026';

export const roadmapReleases: RoadmapRelease[] = [
  {
    id: 'next',
    tide: 'next tide',
    version: '1.11',
    status: 'planned',
    title: 'Automation around your data',
    summary:
      'More ways in for your data, alerts that know what normal looks like, an assistant that works with your own model key, and status pages rebuilt from scratch.',
    items: [
      {
        area: 'ingestion',
        title: 'Native syslog with CEF',
        text: 'Firewalls and network devices send syslog over TCP, UDP or TLS straight to LogTide.',
      },
      {
        area: 'ingestion',
        title: 'Elasticsearch and Splunk endpoints',
        text: 'Point Filebeat, Logstash or a Splunk forwarder at LogTide without changing agent.',
      },
      {
        area: 'ingestion',
        title: 'Prometheus remote write',
        text: 'Prometheus writes its metrics into LogTide.',
      },
      {
        area: 'uptime',
        title: 'New status pages',
        text: 'Rebuilt from scratch: component groups, incident timelines, maintenance windows and a design of their own.',
      },
      {
        area: 'uptime',
        title: 'SLOs',
        text: 'Objectives with error budget and burn rate, and windows you can exclude.',
      },
      {
        area: 'alerts',
        title: 'Anomaly alerts',
        text: 'Alerts that compare logs, metrics and spans with their usual pattern for that hour and day.',
      },
      {
        area: 'security',
        title: 'Wider threat intelligence',
        text: 'Indicators for domains, URLs and file hashes, with feeds loaded from a URL.',
      },
      {
        area: 'security',
        title: 'Two-factor authentication',
        text: 'TOTP codes for sign-in and a list of your active sessions.',
      },
      {
        area: 'logs',
        title: 'Metrics from logs',
        text: 'Scheduled aggregations that turn log volumes into metrics for light alerts and dashboards.',
      },
      {
        area: 'dashboards',
        title: 'Public links and scheduled reports',
        text: 'Share a dashboard read-only with a link, or receive it by email on a schedule.',
      },
      {
        area: 'dashboards',
        title: 'Dashboards that build themselves',
        text: 'A ready dashboard the first time a metric arrives, and templates for runtimes and Kubernetes.',
      },
      {
        area: 'ai',
        title: 'Assistant with your own model key',
        text: 'Ask a question in plain words and get a query, or a summary of an incident. Personal data is masked before anything leaves.',
      },
      {
        area: 'ai',
        title: 'Managed AI',
        text: 'The same assistant with the model provided by us, no key needed.',
        cloud: true,
      },
      {
        area: 'errors',
        title: 'Errors with owners and release health',
        text: 'Why an event was grouped, who owns the code, which commit is suspect, and crash-free sessions per release.',
      },
      {
        area: 'platform',
        title: 'OpenAPI spec and MCP sign-in with OAuth',
        text: 'A generated OpenAPI specification, and OAuth for agents that connect through MCP.',
      },
      {
        area: 'platform',
        title: 'SAML',
        text: 'SAML 2.0 single sign-on for organizations, next to OIDC.',
        cloud: true,
      },
      {
        area: 'security',
        title: 'Compliance reports',
        text: 'A formal report per framework, exportable and on a schedule, built on the compliance mapping.',
        cloud: true,
      },
    ],
  },
];

export const roadmapThemes: RoadmapTheme[] = [
  {
    title: 'Access and storage',
    summary: 'Finer control over who can do what, and a cheaper home for old data.',
    items: [
      { text: 'Read-only role' },
      { text: 'Custom roles and per-project permissions', cloud: true },
      { text: 'Archive to your own S3 bucket, with restore' },
      { text: 'Managed long-term archive', cloud: true },
      { text: 'Choice of data region', cloud: true },
      { text: 'Terraform provider' },
      { text: 'Counts and groupings in the query language' },
    ],
  },
  {
    title: 'Monitoring and scale',
    summary: 'From the page that wakes someone up to the cluster it runs on.',
    items: [
      { text: 'On-call schedules, escalation and overrides' },
      { text: 'SMS and phone call notifications', cloud: true },
      { text: 'Uptime probes from several regions', cloud: true },
      { text: 'Browser checks' },
      { text: 'Kubernetes pages for clusters, nodes and pods' },
      { text: 'A subset of PromQL' },
      { text: 'Horizontal scaling of the whole stack' },
      { text: 'Kafka as a source, tail sampling for traces' },
    ],
  },
  {
    title: 'Clients and sessions',
    summary: 'More of what happens on the user side of the screen.',
    items: [
      { text: 'Ingestion compatible with Sentry SDKs' },
      { text: 'Session replay, tied to logs, errors and traces' },
      { text: 'Mobile SDKs' },
      { text: 'A translated interface' },
      { text: 'Continuous profiling' },
    ],
  },
  {
    title: 'Advanced security',
    summary: 'Detection that connects events over time and acts on them.',
    items: [
      { text: 'Sigma correlation rules' },
      { text: 'Automatic actions when a rule fires' },
      { text: 'File integrity and package inventory in the agent' },
    ],
  },
];
