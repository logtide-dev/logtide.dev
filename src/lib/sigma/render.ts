import type { Explanation, FieldExplanation, SelectionExplanation, Verdict } from '@logtide/sigma-engine';
import type { Results } from './evaluate';
import { condition as conditionTokens, fieldKey, nodes } from './highlight';

// Rules and events are typed by whoever made the link: they only ever become
// text nodes, never HTML.
type Child = Node | string | false | undefined;

function el(tag: string, className = '', ...children: Child[]): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((c): c is Node | string => c !== false && c !== undefined && c !== ''));
  return node;
}

const TONE = { yes: 'text-success-text', no: 'text-muted-foreground', bad: 'text-destructive-text', unsure: 'text-warning-text' };
const tone = (v: Verdict) => (v === null ? TONE.unsure : v ? TONE.yes : TONE.no);
const word = (v: Verdict) => (v === null ? 'not decided' : v ? 'true' : 'false');
const sign = (v: Verdict) => (v === null ? '?' : v ? '✓' : '✗');

const MAX_SHOWN = 160;
function show(value: unknown): string {
  const text = typeof value === 'string' ? value : JSON.stringify(value) ?? String(value);
  return text.length > MAX_SHOWN ? `${text.slice(0, MAX_SHOWN)}…` : text;
}

function mark(v: Verdict): HTMLElement {
  const icon = el('span', `w-4 shrink-0 text-center font-mono ${tone(v)}`, sign(v));
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

function chips(value: unknown): HTMLElement {
  const values = Array.isArray(value) ? value : [value];
  const box = el('span', 'inline-flex flex-wrap gap-1');
  for (const item of values.slice(0, 8)) {
    box.append(el('code', `whitespace-pre-wrap break-all rounded bg-foreground/[0.06] px-1.5 py-0.5 text-[12.5px] ${typeof item === 'string' ? 'tk-string' : 'tk-number'}`, item === null ? 'null' : show(item)));
  }
  if (values.length > 8) box.append(el('span', 'text-muted-foreground', `and ${values.length - 8} more`));
  return box;
}

function fieldRow(field: FieldExplanation): HTMLElement {
  const found = field.present
    ? el('span', '', 'the event has ', chips(field.value === undefined ? null : [field.value]))
    : el('span', 'text-warning-text', 'not in the event');
  return el(
    'li',
    'flex gap-2 py-2',
    mark(field.result),
    el(
      'div',
      'min-w-0 flex-1 text-sm',
      el('div', 'flex flex-wrap items-baseline gap-x-2 gap-y-1', el('code', 'break-all font-medium', ...nodes(fieldKey(field.key))), chips(field.expected), el('span', 'sr-only', `: ${word(field.result)}`)),
      el('div', 'mt-1 flex flex-wrap items-baseline gap-1 text-muted-foreground', found)
    )
  );
}

function selectionBox(selection: SelectionExplanation): HTMLElement {
  const list = el('ul', 'mt-1 divide-y divide-border');
  selection.items.forEach((item, i) => {
    if (i > 0) list.append(el('li', 'py-1 font-mono text-xs text-muted-foreground', 'or'));
    for (const field of item.fields ?? []) list.append(fieldRow(field));
    if (item.keywords) {
      list.append(el('li', 'flex gap-2 py-2 text-sm', mark(item.result), el('div', 'min-w-0', 'any field contains ', chips(item.keywords))));
    }
  });
  return el(
    'section',
    'border-t border-border px-4 py-3 sm:px-5',
    el('h4', 'flex items-baseline gap-2 text-sm font-semibold', el('code', '', selection.name), el('span', `font-mono text-xs font-normal ${tone(selection.result)}`, word(selection.result))),
    list
  );
}

/** The condition as written, each selection in the colour of its result. */
function conditionLine(condition: string, selections: SelectionExplanation[]): HTMLElement {
  const results = new Map(selections.map((s) => [s.name, s.result]));
  const line = el('code', 'break-words text-sm');
  for (const token of conditionTokens(condition)) {
    const result = results.get(token[0]);
    if (result === undefined) line.append(...nodes([token]));
    else line.append(el('span', `${tone(result)} underline decoration-dotted underline-offset-4`, token[0]));
  }
  return line;
}

/** Why a rule stays silent, when it can be told in one line. */
export function reason({ outcome, conditions, selections }: Explanation): string {
  if (outcome === 'undecided') return 'It took too long on this event, so there is no answer.';
  if (outcome === 'match') return '';
  const text = conditions.map((c) => c.condition).join(' ');
  const excluded = selections.filter((s) => s.result && new RegExp(`\\bnot\\s+${s.name.replace(/\W/g, '\\$&')}(?![\\w-])`).test(text));
  if (excluded.length > 0) return `“${excluded[0].name}” is true, and the condition excludes it.`;
  const missing = selections.find((s) => s.result === false && !new RegExp(`\\bnot\\s+${s.name.replace(/\W/g, '\\$&')}(?![\\w-])`).test(text));
  if (!missing) return '';
  const fields = missing.items.flatMap((i) => i.fields ?? []).filter((f) => f.result === false);
  const absent = fields.filter((f) => !f.present).map((f) => f.field);
  if (absent.length > 0) return `“${missing.name}” is false: the event has no ${absent.slice(0, 3).join(', ')}.`;
  if (fields.length > 0) return `“${missing.name}” is false because of ${fields[0].field}.`;
  return `“${missing.name}” is false.`;
}

const OUTCOME = {
  match: { text: 'Matches', className: 'bg-success/15 text-success-text', card: 'border-success/40', head: 'bg-success/[0.07]' },
  no_match: { text: 'Does not match', className: 'bg-info/15 text-info-text', card: 'border-info/30', head: 'bg-info/[0.06]' },
  undecided: { text: 'Not decided', className: 'bg-warning/15 text-warning-text', card: 'border-warning/40', head: 'bg-warning/[0.07]' },
};

function ruleCard(explanation: Explanation): HTMLElement {
  const { rule, outcome, conditions, selections, notes } = explanation;
  const badge = OUTCOME[outcome];
  const why = reason(explanation);
  return el(
    'article',
    `code-surface overflow-hidden rounded-xl border ${badge.card}`,
    el(
      'header',
      `px-4 py-4 sm:px-5 ${badge.head}`,
      el(
        'div',
        'flex flex-wrap items-center gap-x-3 gap-y-2',
        el('span', `rounded-md px-2 py-1 text-sm font-semibold ${badge.className}`, badge.text),
        el('h3', 'min-w-0 break-words font-semibold', rule.title)
      ),
      why && el('p', 'mt-3 text-sm', why),
      ...notes.map((note) => el('p', 'mt-2 text-sm text-warning-text', note)),
      ...conditions.map((c) => el('p', 'mt-3 text-muted-foreground', el('span', 'mr-2 text-xs', 'condition'), conditionLine(c.condition, selections)))
    ),
    ...selections.map(selectionBox)
  );
}

export function message(kind: 'error' | 'warning' | 'info', title: string, text = ''): HTMLElement {
  const color = { error: 'border-destructive/40 text-destructive-text', warning: 'border-warning/40 text-warning-text', info: 'border-border text-muted-foreground' }[kind];
  return el('div', `rounded-xl border bg-card px-4 py-3 text-sm sm:px-5 ${color}`, el('p', 'font-semibold', title), text && el('pre', 'mt-1 whitespace-pre-wrap break-words font-mono text-[12.5px] text-foreground/80', text));
}

function correlationCard(result: Results['correlations'][number]): HTMLElement {
  const fired = result.fired.length > 0;
  const look = fired ? OUTCOME.match : OUTCOME.no_match;
  return el(
    'article',
    `code-surface rounded-xl border px-4 py-4 sm:px-5 ${look.card} ${look.head}`,
    el(
      'div',
      'flex flex-wrap items-center gap-x-3 gap-y-2',
      el('span', `rounded-md px-2 py-1 text-sm font-semibold ${look.className}`, fired ? 'Fires' : 'Does not fire'),
      el('h3', 'min-w-0 break-words font-semibold', result.title)
    ),
    ...result.fired.map(({ event, group, count }) => {
      const by = Object.entries(group).map(([name, value]) => `${name} ${show(value)}`).join(', ');
      return el('p', 'mt-3 text-sm', `At event ${event + 1}${by && `, for ${by}`}: ${count} in the time span.`);
    }),
    result.note && el('p', 'mt-3 text-sm text-warning-text', result.note)
  );
}

/** Draws the results; `chosen` is the event whose rules are explained. */
export function results(report: Results, chosen: number, choose: (event: number) => void): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const p of report.problems) {
    const title = p.code === 'invalid_yaml' ? 'The rule is not valid YAML' : `${p.ruleTitle ?? 'This rule'} cannot be evaluated`;
    out.push(message('error', title, p.path ? `${p.path}\n${p.message}` : p.message));
  }
  for (const w of report.warnings) out.push(message('warning', 'This may not mean what it says', w.path ? `${w.path}\n${w.message}` : w.message));
  if (report.cut) out.push(message('info', report.cut));
  out.push(...report.correlations.map(correlationCard));

  if (report.events.length > 1 && report.events[0].length > 0) {
    const bar = el('div', 'flex flex-wrap items-center gap-2', el('span', 'mr-1 text-sm text-muted-foreground', 'Event'));
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Event to explain');
    report.events.forEach((rules, i) => {
      const hit = rules.some((r) => r.outcome === 'match');
      const button = el('button', `h-9 min-w-9 rounded-lg border px-2 font-mono text-sm transition-colors ${i === chosen ? 'border-primary bg-nav-active text-nav-active-foreground' : 'border-border hover:bg-muted'}`, String(i + 1), hit && el('span', 'ml-1 text-success-text', '✓'));
      button.setAttribute('type', 'button');
      button.setAttribute('aria-pressed', String(i === chosen));
      button.setAttribute('aria-label', `Event ${i + 1}, ${hit ? 'a rule matches' : 'no rule matches'}`);
      button.addEventListener('click', () => choose(i));
      bar.append(button);
    });
    out.push(bar);
  }
  out.push(...(report.events[chosen] ?? []).map(ruleCard));
  if (out.length === 0) out.push(message('info', 'There is no rule to evaluate in this text.'));
  return out;
}
