// Prompt copied by the "Set up with your agent" buttons. With a page it sends
// the agent to that guide; without one it lets the agent pick the guide from
// llms.txt. Every URL in it is a page of this site.

const SITE = 'https://logtide.dev';

export function agentPrompt(page?: { path: string; name: string }): string {
  const read = page
    ? `Read ${SITE}${page.path} (${page.name}) and follow it for this project.`
    : `Read ${SITE}/llms.txt and open the SDK or integration guide that matches this project's stack.`;

  return [
    'Set up LogTide (open-source log management, https://logtide.dev) in this project.',
    '',
    `1. ${read}`,
    '2. Read the LogTide credentials (the DSN, or the API URL and API key) from environment variables. Never hard-code them. Ask me for the values: I copy them from my LogTide project, on https://app.logtide.dev or on my self-hosted instance.',
    '3. Send one test log, then tell me how to check that it arrived in LogTide.',
    '',
    `If something in the guide does not fit this project, check ${SITE}/llms.txt for a closer guide before improvising.`,
  ].join('\n');
}
