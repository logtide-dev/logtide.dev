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
    version: '1.10',
    status: 'planned',
    title: 'Deeper security, stronger log search',
    summary:
      'The SIEM gets the tools to judge and manage detection coverage, and logs get the query power and intake they were missing.',
    items: [
      {
        area: 'security',
        title: 'ATT&CK coverage matrix',
        text: 'See which techniques your active rules cover, which rules are switched off, and where you have no coverage at all.',
      },
      {
        area: 'security',
        title: 'Rule lifecycle',
        text: 'Draft, test and production states for detection rules, with a test run on sample logs before a rule goes live.',
      },
      {
        area: 'security',
        title: 'Sigma rules from your own git repository',
        text: 'Sync rules from any repository, public or private, pinned to a version, next to the SigmaHQ sync.',
      },
      {
        area: 'security',
        title: 'Log source mapping for Sigma',
        text: 'Map your services to Sigma log sources so community rules match the logs you already send.',
      },
      {
        area: 'security',
        title: 'Compliance mapping',
        text: 'Rules tagged with NIS2, ISO 27001, GDPR, SOC 2 and PCI DSS controls, and a dashboard for each framework.',
      },
      {
        area: 'security',
        title: 'Richer incidents',
        text: 'Open an incident by hand, edit its severity and title, set priority and TLP, and jump from an incident to its logs.',
      },
      {
        area: 'security',
        title: 'Incidents from other tools',
        text: 'A generic webhook plus receivers for Wazuh and osquery events, so their findings land in the same inbox.',
      },
      {
        area: 'logs',
        title: 'Regex and nested conditions',
        text: 'Regular expressions, nested parentheses and OR across different fields in the query language.',
      },
      {
        area: 'logs',
        title: 'Log patterns',
        text: 'Recurring patterns found for you, and a comparison of what changed between two time ranges.',
      },
      {
        area: 'logs',
        title: 'Pipelines before storage',
        text: 'Parsing pipelines run before a log is stored, on every storage engine, so rules and alerts see the extracted fields. Test a pipeline on real rows before saving it.',
      },
      {
        area: 'ingestion',
        title: 'OTLP over gRPC',
        text: 'Collectors and SDKs that default to gRPC connect without switching exporter.',
      },
      {
        area: 'ai',
        title: 'LLM cost',
        text: 'Cost per conversation and per model from tokens and an editable price list, with SDK helpers for gen_ai spans.',
      },
      {
        area: 'alerts',
        title: 'More destinations, and issues from errors',
        text: 'Telegram, Pushover, Opsgenie and ntfy. Create a GitHub, Linear or Jira issue from an error group.',
      },
      {
        area: 'uptime',
        title: 'Domain expiry monitors',
        text: 'A warning before a domain registration runs out, next to the SSL and DNS checks.',
      },
      {
        area: 'platform',
        title: 'Charts in your time zone',
        text: 'Daily charts follow the time zone you chose, the same way on every storage engine.',
      },
    ],
  },
  {
    id: 'after',
    tide: 'following tide',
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
        title: 'Behavioural detectors and risk score',
        text: 'Impossible travel and unusual log volume, and a risk score per user, IP and host that opens an incident past a threshold.',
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
