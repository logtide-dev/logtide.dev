---
title: "Security Monitoring and Threat Detection"
description: "Build SIEM-like security monitoring with LogTide. Detect suspicious logins, brute force attacks, and security anomalies."
category: "security"
difficulty: "advanced"
icon: "lucide:shield-alert"
industries:
  - "SaaS"
  - "Fintech"
  - "Healthcare"
  - "E-commerce"
highlights:
  - "Brute force detection"
  - "Suspicious login alerts"
  - "Real-time monitoring"
  - "Audit trails"
relatedIntegrations:
  - "nginx"
  - "nodejs"
relatedUseCases:
  - "gdpr-compliance"
keywords:
  - "security logging"
  - "SIEM alternative"
  - "threat detection"
  - "brute force detection"
  - "security monitoring"
  - "audit logging"
faqs:
  - question: "How does LogTide detect security threats like brute force attacks?"
    answer: "LogTide has two tools. A threshold alert rule counts the logs that match a query over a time window, for example failed logins in five minutes. It counts them all together, not separately for each IP address. Sigma rules, including community ones, check each log on its own and flag single suspicious events; they cannot count."
  - question: "Is LogTide a viable open-source SIEM alternative?"
    answer: "LogTide provides core SIEM capabilities including real-time threat detection, Sigma rule support, structured audit trails, and alerting to Slack, Teams, PagerDuty, email or webhooks, with no per-event security pricing. Self-hosted, your security logs stay on infrastructure you control; LogTide Cloud is the EU-hosted option."
  - question: "What types of security events can LogTide monitor?"
    answer: "LogTide can monitor authentication events such as login successes and failures, brute force detection, privilege escalation via role changes, API abuse through rate limit violations, SQL injection and XSS attempts, and off-hours admin activity. The structured security logger pattern described in this guide standardises severity levels across all these event types."
  - question: "How does LogTide support compliance audit trails for SOC2 or ISO27001?"
    answer: "LogTide stores every security and audit event as a structured, timestamped log record covering who performed an action, what resource was affected, where the request originated, and whether it succeeded. Retention is set per organization (1 to 365 days), so a one-year window for security events is possible but not per event type. LogTide can serve as the audit log source for SOC2 and ISO27001 evidence, but it is not itself certified and does not make you compliant on its own."
---

Traditional SIEM solutions are often expensive and complex. LogTide has a built-in SIEM (Sigma rules, incidents, MITRE ATT&CK mapping) included in every plan and when self-hosted. This guide shows you how to detect threats, monitor for anomalies, and maintain audit trails.

## Why Security Monitoring with LogTide?

- **Cost-effective**: No per-GB pricing that punishes security logging
- **Self-hosted option**: Keep security data in your infrastructure
- **Real-time alerting**: Immediate notification of security events
- **Correlation**: Link security events across your entire stack
- **Compliance**: Audit trail evidence for SOC2 and ISO27001 programs

## Security Logging Architecture

**Data Sources:**
- **nginx/WAF**: Access logs, blocked requests, rate limiting
- **API Servers**: Authentication events, authorization failures
- **Database**: Query audit logs, connection events
- **Auth Service**: Login attempts, password resets, MFA events

**Processing:**
- All security events flow into LogTide with severity levels
- Real-time detection rules analyze incoming logs
- Alerts trigger via Slack, PagerDuty, or webhooks
- Long-term archive to S3 for compliance

## Implementation

### 1. Security Event Logging

Create a dedicated security logger:

```typescript
// lib/security-logger.ts
import { LogTideClient } from '@logtide/sdk-node';

const client = new LogTideClient({
  apiUrl: process.env.LOGTIDE_API_URL!,
  apiKey: process.env.LOGTIDE_API_KEY!,
  globalMetadata: {
    service: 'security',
    environment: process.env.NODE_ENV,
  },
});

interface SecurityEvent {
  event: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  userId?: string;
  ip?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

export const securityLogger = {
  log(event: SecurityEvent) {
    const level = event.severity === 'critical' || event.severity === 'high'
      ? 'error'
      : event.severity === 'medium'
      ? 'warn'
      : 'info';

    client[level]('security', `SECURITY: ${event.event}`, {
      security_event: event.event,
      severity: event.severity,
      user_id: event.userId,
      source_ip: event.ip,
      user_agent: event.userAgent,
      ...event.metadata,
    });
  },

  // Convenience methods
  loginSuccess(userId: string, ip: string, method: string) {
    this.log({
      event: 'login_success',
      severity: 'low',
      userId,
      ip,
      metadata: { method },
    });
  },

  loginFailed(email: string, ip: string, reason: string) {
    this.log({
      event: 'login_failed',
      severity: 'medium',
      ip,
      metadata: { email_hash: hashEmail(email), reason },
    });
  },

  suspiciousActivity(event: string, details: Record<string, unknown>) {
    this.log({
      event,
      severity: 'high',
      ...details,
    });
  },

  criticalAlert(event: string, details: Record<string, unknown>) {
    this.log({
      event,
      severity: 'critical',
      ...details,
    });
  },
};
```

### 2. Authentication Monitoring

```typescript
// auth/login.ts
import { securityLogger } from '@/lib/security-logger';
import { RateLimiter } from '@/lib/rate-limiter';

const loginLimiter = new RateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const ip = req.ip;
  const userAgent = req.headers['user-agent'];

  // Check rate limit
  const rateLimitResult = await loginLimiter.check(ip);
  if (!rateLimitResult.allowed) {
    securityLogger.suspiciousActivity('brute_force_detected', {
      ip,
      userAgent,
      attempts: rateLimitResult.attempts,
      metadata: { email_hash: hashEmail(email) },
    });

    return res.status(429).json({
      error: 'Too many login attempts. Please try again later.',
    });
  }

  try {
    const user = await authenticate(email, password);

    if (!user) {
      securityLogger.loginFailed(email, ip, 'invalid_credentials');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check for suspicious patterns
    await checkLoginAnomalies(user, ip, userAgent);

    securityLogger.loginSuccess(user.id, ip, 'password');

    const token = generateToken(user);
    res.json({ token });
  } catch (error) {
    securityLogger.log({
      event: 'login_error',
      severity: 'high',
      ip,
      metadata: {
        email_hash: hashEmail(email),
        error: error.message,
      },
    });

    res.status(500).json({ error: 'Login failed' });
  }
});

async function checkLoginAnomalies(user: User, ip: string, userAgent: string) {
  // Check for new device
  const knownDevices = await getKnownDevices(user.id);
  const deviceFingerprint = generateFingerprint(userAgent);

  if (!knownDevices.includes(deviceFingerprint)) {
    securityLogger.log({
      event: 'new_device_login',
      severity: 'medium',
      userId: user.id,
      ip,
      userAgent,
      metadata: { fingerprint: deviceFingerprint },
    });

    // Optionally send notification to user
    await notifyNewDeviceLogin(user, ip, userAgent);
  }

  // Check for impossible travel
  const lastLogin = await getLastLogin(user.id);
  if (lastLogin && isImpossibleTravel(lastLogin.ip, ip, lastLogin.time)) {
    securityLogger.suspiciousActivity('impossible_travel', {
      userId: user.id,
      ip,
      metadata: {
        previous_ip: lastLogin.ip,
        previous_time: lastLogin.time,
        time_diff_minutes: (Date.now() - lastLogin.time) / 60000,
      },
    });
  }

  // Check for unusual time
  const userTimezone = user.timezone || 'UTC';
  const localHour = getLocalHour(userTimezone);
  if (localHour >= 1 && localHour <= 5) {
    securityLogger.log({
      event: 'unusual_hour_login',
      severity: 'low',
      userId: user.id,
      ip,
      metadata: { local_hour: localHour, timezone: userTimezone },
    });
  }
}
```

### 3. API Rate Limiting and Abuse Detection

```typescript
// middleware/rate-limit.ts
import { securityLogger } from '@/lib/security-logger';

interface RateLimitConfig {
  windowMs: number;
  max: number;
  keyGenerator?: (req: Request) => string;
}

export function createRateLimiter(config: RateLimitConfig) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return async (req: Request, res: Response, next: NextFunction) => {
    const key = config.keyGenerator?.(req) || req.ip;
    const now = Date.now();

    let record = hits.get(key);
    if (!record || record.resetAt < now) {
      record = { count: 0, resetAt: now + config.windowMs };
      hits.set(key, record);
    }

    record.count++;

    if (record.count > config.max) {
      // Log rate limit violation
      securityLogger.log({
        event: 'rate_limit_exceeded',
        severity: record.count > config.max * 2 ? 'high' : 'medium',
        ip: req.ip,
        metadata: {
          path: req.path,
          method: req.method,
          attempts: record.count,
          limit: config.max,
          user_id: req.user?.id,
        },
      });

      res.set('Retry-After', Math.ceil((record.resetAt - now) / 1000).toString());
      return res.status(429).json({
        error: 'Too many requests',
        retryAfter: record.resetAt,
      });
    }

    next();
  };
}

// Apply different limits to different endpoints
app.use('/api/auth/*', createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
}));

app.use('/api/password-reset', createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
}));

app.use('/api/*', createRateLimiter({
  windowMs: 60 * 1000,
  max: 100,
  keyGenerator: (req) => req.user?.id || req.ip,
}));
```

### 4. Privilege Escalation Monitoring

```typescript
// middleware/audit-sensitive.ts
import { securityLogger } from '@/lib/security-logger';

const SENSITIVE_OPERATIONS = [
  { method: 'POST', path: '/api/users', event: 'user_created' },
  { method: 'DELETE', path: '/api/users/:id', event: 'user_deleted' },
  { method: 'PUT', path: '/api/users/:id/role', event: 'role_changed' },
  { method: 'POST', path: '/api/api-keys', event: 'api_key_created' },
  { method: 'DELETE', path: '/api/api-keys/:id', event: 'api_key_revoked' },
  { method: 'PUT', path: '/api/settings/security', event: 'security_settings_changed' },
];

export function auditSensitiveOperations(req: Request, res: Response, next: NextFunction) {
  const operation = SENSITIVE_OPERATIONS.find(op =>
    op.method === req.method && matchPath(op.path, req.path)
  );

  if (operation) {
    // Log before operation
    securityLogger.log({
      event: `${operation.event}_attempted`,
      severity: 'medium',
      userId: req.user?.id,
      ip: req.ip,
      metadata: {
        path: req.path,
        method: req.method,
        target_id: req.params.id,
      },
    });

    // Capture response
    const originalJson = res.json.bind(res);
    res.json = function(body) {
      // Log after operation
      securityLogger.log({
        event: res.statusCode < 400 ? operation.event : `${operation.event}_failed`,
        severity: res.statusCode < 400 ? 'medium' : 'high',
        userId: req.user?.id,
        ip: req.ip,
        metadata: {
          path: req.path,
          method: req.method,
          target_id: req.params.id,
          status_code: res.statusCode,
        },
      });

      return originalJson(body);
    };
  }

  next();
}
```

### 5. SQL Injection and XSS Detection

```typescript
// middleware/input-validation.ts
import { securityLogger } from '@/lib/security-logger';

const SQL_INJECTION_PATTERNS = [
  /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|ALTER)\b)/i,
  /(--|#|\/\*)/,
  /(\bOR\b\s+\d+\s*=\s*\d+)/i,
  /('\s*OR\s*')/i,
];

const XSS_PATTERNS = [
  /<script\b[^>]*>/i,
  /javascript:/i,
  /on\w+\s*=/i,
  /<iframe/i,
  /<object/i,
];

export function detectMaliciousInput(req: Request, res: Response, next: NextFunction) {
  const inputs = [
    ...Object.values(req.query),
    ...Object.values(req.params),
    ...(req.body ? Object.values(flattenObject(req.body)) : []),
  ].filter(v => typeof v === 'string');

  for (const input of inputs) {
    // Check for SQL injection
    for (const pattern of SQL_INJECTION_PATTERNS) {
      if (pattern.test(input)) {
        securityLogger.criticalAlert('sql_injection_attempt', {
          ip: req.ip,
          userId: req.user?.id,
          userAgent: req.headers['user-agent'],
          metadata: {
            path: req.path,
            method: req.method,
            pattern: pattern.source,
            // Don't log the actual input to avoid log injection
            input_length: input.length,
          },
        });

        return res.status(400).json({ error: 'Invalid input' });
      }
    }

    // Check for XSS
    for (const pattern of XSS_PATTERNS) {
      if (pattern.test(input)) {
        securityLogger.suspiciousActivity('xss_attempt', {
          ip: req.ip,
          userId: req.user?.id,
          userAgent: req.headers['user-agent'],
          metadata: {
            path: req.path,
            method: req.method,
            pattern: pattern.source,
          },
        });

        return res.status(400).json({ error: 'Invalid input' });
      }
    }
  }

  next();
}
```

## Detection Rules

LogTide offers two kinds, and they do different things:

- A **log alert rule** counts the logs that match a query in a time window and fires at a threshold. It counts all matching logs together: it cannot count per IP address or per user, and it cannot join two kinds of event.
- A **Sigma rule** checks each log on its own. It does not evaluate `count()`, `near` or `timeframe`.

If you need a count per IP address, count in your application, as the rate limiter above does, and log one event when the limit is passed.

### Brute Force Attack

An alert rule on `security_event:login_failed`, threshold 11, window 5 minutes. For a count per IP address, alert on the `brute_force_detected` event that the login code above logs, with threshold 1.

### Account Takeover Attempt

LogTide cannot join a login with an earlier password reset. Detect this in your application and log it as one event, then alert on that event.

### Privilege Escalation

A Sigma rule, because one event is enough:

```yaml
title: User Promoted to Admin
level: high
# logsource limits the rule to logs whose "category" field, or service name, is "audit"
logsource:
  category: audit
detection:
  selection:
    security_event: role_changed
    new_role: admin
  condition: selection
```

### API Abuse

An alert rule on `security_event:rate_limit_exceeded`, threshold 51, window 60 minutes.

### Impossible Travel

Detect it in your application and log `security_event: impossible_travel`. An alert rule with threshold 1, or a Sigma rule, reports it.

### Off-Hours Admin Activity

LogTide rules cannot filter by time of day. Add a field such as `off_hours: true` when you log the action, and match it with a Sigma rule.

## Real-Time Alerting

### Slack Integration

```typescript
// lib/security-alerts.ts
import { IncomingWebhook } from '@slack/webhook';

const webhook = new IncomingWebhook(process.env.SLACK_SECURITY_WEBHOOK!);

export async function sendSecurityAlert(event: SecurityEvent) {
  if (event.severity !== 'high' && event.severity !== 'critical') {
    return;
  }

  const color = event.severity === 'critical' ? '#FF0000' : '#FFA500';

  await webhook.send({
    attachments: [{
      color,
      title: `🚨 Security Alert: ${event.event}`,
      fields: [
        { title: 'Severity', value: event.severity.toUpperCase(), short: true },
        { title: 'IP Address', value: event.ip || 'Unknown', short: true },
        { title: 'User ID', value: event.userId || 'N/A', short: true },
        { title: 'Time', value: new Date().toISOString(), short: true },
      ],
      footer: 'LogTide Security Monitoring',
    }],
  });
}
```

### PagerDuty Integration

```typescript
// lib/pagerduty.ts
import { event } from '@pagerduty/pdjs';

export async function triggerIncident(securityEvent: SecurityEvent) {
  if (securityEvent.severity !== 'critical') {
    return;
  }

  await event({
    data: {
      routing_key: process.env.PAGERDUTY_ROUTING_KEY!,
      event_action: 'trigger',
      dedup_key: `security-${securityEvent.event}-${securityEvent.ip}`,
      payload: {
        summary: `Critical Security Event: ${securityEvent.event}`,
        severity: 'critical',
        source: 'LogTide Security Monitoring',
        custom_details: {
          event: securityEvent.event,
          ip: securityEvent.ip,
          user_id: securityEvent.userId,
          ...securityEvent.metadata,
        },
      },
    },
  });
}
```

## Audit Trail for Compliance

### SOC2 / ISO27001 Requirements

```typescript
// All security events should include:
interface AuditEvent {
  // Who
  user_id: string;
  user_email: string;
  user_role: string;

  // What
  action: string;
  resource_type: string;
  resource_id: string;

  // When
  timestamp: string;

  // Where
  source_ip: string;
  user_agent: string;
  session_id: string;

  // Result
  success: boolean;
  error_message?: string;
}

export function logAuditEvent(event: AuditEvent) {
  client.info('audit', 'AUDIT', {
    ...event,
    audit: true, // Flag for compliance queries
  });
}
```

### Retention Policy

For compliance, configure retention:
- Security events: 1 year minimum
- Audit logs: 7 years (financial services)
- Access logs: 90 days

## Security Monitoring Checklist

- [ ] **Authentication Events**
    - [ ] Login success/failure with IP and device
    - [ ] Password reset requests
    - [ ] MFA enablement/disablement
    - [ ] Session creation/termination

- [ ] **Authorization Events**
    - [ ] Role changes
    - [ ] Permission grants/revokes
    - [ ] API key creation/revocation
    - [ ] Resource access attempts

- [ ] **Data Access**
    - [ ] Sensitive data queries
    - [ ] Bulk exports
    - [ ] PII access

- [ ] **Infrastructure**
    - [ ] Failed SSH attempts
    - [ ] Firewall blocks
    - [ ] Certificate errors

- [ ] **Anomaly Detection**
    - [ ] Impossible travel
    - [ ] Unusual access patterns
    - [ ] Off-hours activity

## Common Pitfalls

### 1. "We log everything, we're secure"

Logging without monitoring is useless.

**Solution:** Set up active alerts for critical events.

### 2. "Our logs contain too much noise"

Then you'll miss the real threats.

**Solution:** Severity levels and filtered dashboards.

### 3. "We'll investigate breaches after they happen"

By then it's too late.

**Solution:** Real-time alerting for suspicious patterns.

## Next Steps

- [nginx Integration](/integrations/nginx/) - Web server security logs
- [Node.js SDK](/integrations/nodejs/) - Application security logging
- [GDPR Compliance](/use-cases/gdpr-compliance/) - Privacy requirements
