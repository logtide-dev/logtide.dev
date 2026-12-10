// FAQ entries of /pricing/.

export const pricingFaqs: { question: string; answer: string }[] = [
  {
    question: 'How is usage measured?',
    answer:
      'Usage is the size of the data we store for you: each log record, span and metric datapoint as JSON, before compression, summed across all three signals. The quota resets on the 1st of each month (UTC). A typical log line is 300 bytes to 1 KB, so 100 GB is roughly 100 to 350 million log lines per month. Metric datapoints also have a monthly cap: 20 million on Free, 250 million on Pro and 1 billion on Pro Plus.',
  },
  {
    question: 'What happens when I reach my monthly quota?',
    answer:
      'Your monthly quota is the combined total across logs, traces and metrics. On paid plans you get a 10% margin over your quota and an immediate notice as soon as you reach it. After that margin, ingestion pauses until your monthly quota resets on the 1st of the next month (UTC), until you upgrade, or until you add a GB pack. On Pro and Pro Plus a GB pack adds 50 GB and 100 million metric datapoints per month for €15. Quotas reset monthly, whether you pay monthly or annually. You are never charged extra: there are no surprise overage fees.',
  },
  {
    question: 'What about the Free plan?',
    answer:
      'The Free plan has fixed quotas and never charges you. Upgrade to Pro or Pro Plus whenever you need more volume or longer retention.',
  },
  {
    question: 'Is there per-user pricing?',
    answer:
      'No. There is never a per-seat price. Free includes 3 team members, and Pro and Pro Plus include unlimited members, so you can give the whole team access without changing your bill.',
  },
  {
    question: 'Is the SIEM really included in every plan?',
    answer:
      'Yes. Sigma detection rules, incidents and MITRE ATT&CK mapping are part of every plan, including Free. There is no separate security add-on.',
  },
  {
    question: 'Do prices include VAT?',
    answer:
      'It depends on who you are. Consumers in the EU see prices including the VAT of their country. Businesses see prices excluding VAT, and EU businesses with a valid VAT ID pay no VAT (reverse charge). Outside the EU, applicable taxes are added at checkout. The exact VAT is always calculated at checkout by Stripe Tax; use the selector above the plans to see prices for your situation.',
  },
  {
    question: 'How does annual billing work?',
    answer:
      'Annual billing gives you two months free. Pro is €30 a month, or €300 a year. Pro Plus is €100 a month, or €1,000 a year. These are prices excluding VAT; EU consumers see the VAT-inclusive amount for their country in the price selector.',
  },
  {
    question: 'Is there a free trial?',
    answer:
      'Yes. Pro comes with a 14-day free trial. A card is required to start it, and you are charged when the trial ends unless you cancel first. There is one trial per customer and per payment card.',
  },
  {
    question: 'What are the add-ons?',
    answer:
      'Two add-ons are available on paid plans. A GB pack adds 50 GB and 100 million metric datapoints per month for €15, and you can add up to 20 packs. Extended retention keeps your data for 90 days on Pro for €20 a month, or 180 days on Pro Plus for €50 a month. Add-ons are billed with your subscription, and annual billing gives you two months free on them too.',
  },
  {
    question: 'What happens to inactive Free organizations?',
    answer:
      'A Free organization with no member sign-in for 60 days is paused. We email you 7 days before it happens. Paused means data ingestion and uptime checks stop, while your existing data stays available under the plan retention. Any member signing in resumes the organization. Organizations on a paid plan, in a trial, or with an active plan grant, are never paused.',
  },
  {
    question: 'Can I cancel at any time?',
    answer:
      'Yes. You can cancel your subscription whenever you like. Consumers in the EU also have a statutory right of withdrawal, described in our Terms.',
  },
  {
    question: 'What if I need more volume or longer retention?',
    answer: 'Contact us and we will put together a custom plan for your data volume and retention needs.',
  },
  {
    question: 'Should I self-host or use LogTide Cloud?',
    answer:
      'The same open-source core powers both. Self-hosting is free and gives you full control of your infrastructure; LogTide Cloud removes the operations work and gives you a hosted instance with fixed monthly pricing. Pick whichever fits your team.',
  },
  {
    question: 'Which plans include SSO?',
    answer: 'Pro Plus includes single sign-on for your organization: connect any OIDC identity provider (Okta, Microsoft Entra ID, Google Workspace, Keycloak and others), verify your email domains, and optionally require SSO for everyone on those domains. SCIM provisioning is included too. Free and Pro sign in with email and password.',
  },
];
