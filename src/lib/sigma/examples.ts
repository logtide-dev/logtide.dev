export interface Example {
  id: string;
  label: string;
  rule: string;
  event: string;
}

const json = (value: unknown) => JSON.stringify(value, null, 2);

const encodedPowerShell = String.raw`title: PowerShell started with an encoded command
logsource:
  category: process_creation
  product: windows
detection:
  selection:
    Image|endswith: \powershell.exe
    CommandLine|contains:
      - ' -enc '
      - ' -EncodedCommand '
  deployment_tool:
    ParentImage|endswith: \deploy-agent.exe
  condition: selection and not deployment_tool
level: high
`;

// Written for this page. Rules of the SigmaHQ repository ask to name their author.
export const EXAMPLES: Example[] = [
  {
    id: 'match',
    label: 'Encoded PowerShell',
    rule: encodedPowerShell,
    event: json({
      Image: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
      CommandLine: 'powershell.exe -nop -w hidden -enc SQBFAFgA',
      ParentImage: 'C:\\Program Files\\Microsoft Office\\WINWORD.EXE',
      User: 'ACME\\bob',
    }),
  },
  {
    id: 'filtered',
    label: 'Stopped by a filter',
    rule: encodedPowerShell,
    event: json({
      Image: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
      CommandLine: 'powershell.exe -enc SQBFAFgA',
      ParentImage: 'C:\\Tools\\deploy-agent.exe',
      User: 'ACME\\svc-deploy',
    }),
  },
  {
    id: 'nested',
    label: 'Nested JSON and IP ranges',
    rule: `title: Root signs in to the console from outside the office
logsource:
  product: aws
  service: cloudtrail
detection:
  sign_in:
    eventName: ConsoleLogin
    userIdentity.type: Root
  office:
    sourceIPAddress|cidr:
      - 203.0.113.0/24
      - 2001:db8:10::/48
  condition: sign_in and not office
level: high
`,
    event: json({
      eventName: 'ConsoleLogin',
      userIdentity: { type: 'Root', accountId: '111122223333' },
      sourceIPAddress: '198.51.100.23',
      responseElements: { ConsoleLogin: 'Success' },
    }),
  },
  {
    id: 'correlation',
    label: 'Failed sign-ins over time',
    rule: `title: Failed sign-in
name: failed_sign_in
logsource:
  category: authentication
detection:
  selection:
    action: login
    outcome: failure
  condition: selection
level: low
---
title: Many failed sign-ins from one address
correlation:
  type: event_count
  rules:
    - failed_sign_in
  group-by:
    - ip
  timespan: 5m
  condition:
    gte: 3
level: high
`,
    event: `[
  { "timestamp": "2026-01-12T09:00:00Z", "action": "login", "outcome": "failure", "ip": "198.51.100.7", "user": "ann" },
  { "timestamp": "2026-01-12T09:01:10Z", "action": "login", "outcome": "failure", "ip": "198.51.100.7", "user": "bob" },
  { "timestamp": "2026-01-12T09:01:30Z", "action": "login", "outcome": "success", "ip": "203.0.113.40", "user": "eve" },
  { "timestamp": "2026-01-12T09:02:05Z", "action": "login", "outcome": "failure", "ip": "198.51.100.7", "user": "carl" }
]`,
  },
];
