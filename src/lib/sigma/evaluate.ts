import {
  loadRules,
  type CorrelationMatch,
  type Explanation,
  type RuleProblem,
  type SigmaEvent,
} from '@logtide/sigma-engine';

/** What the page draws. Everything in it can be sent from the worker. */
export type Report =
  | { status: 'empty' }
  | { status: 'invalid_event'; message: string }
  | ({ status: 'done' } & Results);

export interface Results {
  problems: RuleProblem[];
  warnings: RuleProblem[];
  /** One entry per event, each with every rule in the same order. */
  events: Explanation[][];
  correlations: CorrelationResult[];
  /** Set when part of the input was left out. */
  cut?: string;
}

export interface CorrelationResult {
  title: string;
  fired: Array<{ event: number; group: Record<string, unknown>; count: number }>;
  /** Why it could not count: no event carries a time. */
  note?: string;
}

const MAX_EVENTS = 100;
const MAX_RULES = 20;
const TIME_FIELDS = ['timestamp', '@timestamp', 'time', '_time', 'eventTime', 'UtcTime', 'date'];

const isEvent = (value: unknown): value is SigmaEvent =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** One JSON object, a list of them, or one per line. */
export function readEvents(text: string): SigmaEvent[] | string {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    const lines = text.split('\n').filter((line) => line.trim() !== '');
    try {
      if (lines.length < 2) throw error;
      value = lines.map((line) => JSON.parse(line));
    } catch {
      return `This is not valid JSON: ${(error as Error).message}`;
    }
  }
  const events = Array.isArray(value) ? value : [value];
  if (events.length === 0) return 'The list has no events.';
  return events.every(isEvent) ? events : 'An event is a JSON object, such as { "User": "bob" }.';
}

export function evaluate(ruleText: string, eventText: string): Report {
  if (ruleText.trim() === '' || eventText.trim() === '') return { status: 'empty' };
  const read = readEvents(eventText);
  if (typeof read === 'string') return { status: 'invalid_event', message: read };

  const set = loadRules(ruleText);
  const events = read.slice(0, MAX_EVENTS);
  const rules = set.rules.slice(0, MAX_RULES);
  const cuts = [
    read.length > events.length && `the first ${MAX_EVENTS} events`,
    set.rules.length > rules.length && `the first ${MAX_RULES} rules`,
  ].filter(Boolean);

  return {
    status: 'done',
    problems: [...set.problems],
    warnings: [...set.warnings],
    events: events.map((event) => rules.map((rule) => set.explain(event, rule.id))),
    correlations: set.correlations.length > 0 ? correlate(set, events) : [],
    ...(cuts.length > 0 && { cut: `Only ${cuts.join(' and ')} were tried.` }),
  };
}

function correlate(set: ReturnType<typeof loadRules>, events: SigmaEvent[]): CorrelationResult[] {
  const time = TIME_FIELDS.find((field) => events.some((event) => event[field] !== undefined));
  const follow = set.correlate({ time: time ?? TIME_FIELDS[0] });
  const fired = events.flatMap((event, index) =>
    follow.push(event).correlations.map((match: CorrelationMatch) => ({ index, match }))
  );
  return set.correlations.map((rule) => ({
    title: rule.title,
    fired: fired
      .filter(({ match }) => match.rule.id === rule.id)
      .map(({ index, match }) => ({ event: index, group: match.group, count: match.count })),
    ...(follow.stats.untimed > 0 && {
      note: `${follow.stats.untimed} of ${events.length} events have no time that can be read, so they do not count. Add a "timestamp" to each.`,
    }),
  }));
}
