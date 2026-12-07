// FAQ entries shared by /pricing/ (all of them) and the home page (a selection).

export const pricingFaqs: { question: string; answer: string }[] = [
  {
    question: 'How is usage measured?',
    answer:
      'Usage is the size of the data we store for you: each log record, span and metric datapoint as JSON, before compression, summed across all three signals. The quota resets on the 1st of each month (UTC). A typical log line is 300 bytes to 1 KB, so 100 GB is roughly 100 to 350 million log lines per month. Metric ingestion is subject to fair use.',
  },
  {
    question: 'What happens when I reach my monthly quota?',
    answer:
      'Your monthly quota is the combined total across logs, traces and metrics. On paid plans you get a 10% margin over your quota and an immediate notice as soon as you reach it. After that margin, ingestion pauses until your monthly quota resets on the 1st of the next month (UTC) or until you upgrade. Quotas reset monthly, whether you pay monthly or annually. You are never charged extra: there are no surprise overage fees.',
  },
  {
    question: 'What about the Free plan?',
    answer:
      'The Free plan has fixed quotas and never charges you. Upgrade to Pro or Pro Plus whenever you need more volume or longer retention.',
  },
  {
    question: 'Is there per-user pricing?',
    answer:
      'No. Every plan includes unlimited users, so you can give the whole team access without changing your bill.',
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
      'Pro is $29/month billed monthly, or $24/month billed annually ($288/year). Pro Plus is $99/month billed monthly, or $79/month billed annually ($948/year). These are prices excluding VAT; EU consumers see the VAT-inclusive amount for their country in the price selector.',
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
    answer: 'Per-organization SSO (OIDC) is coming soon and will be included in Pro Plus. It is not available on any plan yet.',
  },
];

const homeQuestions = [
  'Is there per-user pricing?',
  'Is the SIEM really included in every plan?',
  'What about the Free plan?',
  'Should I self-host or use LogTide Cloud?',
];

export const homeFaqs: typeof pricingFaqs = homeQuestions.map((question) => {
  const faq = pricingFaqs.find((f) => f.question === question);
  if (!faq) throw new Error(`Missing pricing FAQ: ${question}`);
  return faq;
});
