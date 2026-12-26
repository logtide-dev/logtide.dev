import type { Report } from './evaluate';
import { EXAMPLES } from './examples';
import { colour, json, yaml } from './highlight';
import { message, results } from './render';
import { fromHash, toHash } from './share';

const WAIT_MS = 250;
const LIMIT_MS = 3_000;
const START_LIMIT_MS = 20_000;

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const rule = get<HTMLTextAreaElement>('sigma-rule');
const event = get<HTMLTextAreaElement>('sigma-event');
const output = get('sigma-results');
const summary = get('sigma-summary');
const example = get<HTMLSelectElement>('sigma-example');
const withEvent = get<HTMLInputElement>('sigma-with-event');
const copy = get<HTMLButtonElement>('sigma-copy');

const drawRule = colour(rule, yaml);
const drawEvent = colour(event, json);

let worker: Worker | null = null;
let ready = false;
let last = 0;
let typing: number | undefined;
let limit: number | undefined;
let chosen = 0;

function start(): Worker {
  ready = false;
  const started = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  started.onmessage = ({ data }: MessageEvent<'ready' | { id: number; report: Report }>) => {
    if (data === 'ready') {
      ready = true;
      if (limit !== undefined) arm(LIMIT_MS);
    } else if (data.id === last) {
      disarm();
      draw(data.report);
    }
  };
  started.onerror = () => {
    stop();
    tell('The engine could not start', message('error', 'The engine could not start', 'Reload the page to try again.'));
  };
  return started;
}

function stop() {
  disarm();
  worker?.terminate();
  worker = null;
}

function disarm() {
  window.clearTimeout(limit);
  limit = undefined;
}

function arm(ms: number) {
  disarm();
  limit = window.setTimeout(() => {
    stop();
    tell('Stopped: it took too long', message('warning', `Stopped after ${LIMIT_MS / 1000} seconds`, 'A regular expression in the rule is probably too slow on this event. Change either to try again.'));
  }, ms);
}

function run() {
  // One that is still busy with the previous text would only make this one wait.
  if (limit !== undefined && ready) stop();
  worker ??= start();
  last += 1;
  arm(ready ? LIMIT_MS : START_LIMIT_MS);
  worker.postMessage({ id: last, rule: rule.value, event: event.value });
}

function tell(text: string, ...nodes: HTMLElement[]) {
  summary.textContent = text;
  output.replaceChildren(...nodes);
}

function draw(report: Report) {
  if (report.status === 'empty') return tell('Paste a rule and an event', message('info', 'Paste a rule and an event to see if they match.'));
  if (report.status === 'invalid_event') return tell('The event cannot be read', message('error', 'The event cannot be read', report.message));
  chosen = Math.min(chosen, report.events.length - 1);
  const hits = report.events.flat().filter((r) => r.outcome === 'match').length;
  const fired = report.correlations.reduce((n, c) => n + c.fired.length, 0);
  const text = [
    hits > 0 ? `${hits} ${hits === 1 ? 'match' : 'matches'}` : 'No match',
    fired > 0 && `${fired} ${fired === 1 ? 'correlation fires' : 'correlations fire'}`,
    report.problems.length > 0 && `${report.problems.length} ${report.problems.length === 1 ? 'problem' : 'problems'}`,
  ];
  const redraw = (index: number) => {
    chosen = index;
    output.replaceChildren(...results(report, chosen, redraw));
    output.querySelector<HTMLElement>('button[aria-pressed="true"]')?.focus();
  };
  tell(text.filter(Boolean).join(', '), ...results(report, chosen, redraw));
}

function fill(texts: { rule: string; event?: string }) {
  rule.value = texts.rule;
  event.value = texts.event ?? '';
  for (const area of [rule, event]) area.scrollTo(0, 0);
  chosen = 0;
  drawRule();
  drawEvent();
  run();
}

function open(): boolean {
  const shared = fromHash(location.hash);
  if (!shared) return false;
  example.value = '';
  fill(shared);
  return true;
}

for (const area of [rule, event]) {
  area.addEventListener('input', () => {
    example.value = '';
    window.clearTimeout(typing);
    typing = window.setTimeout(run, WAIT_MS);
  });
}

example.addEventListener('change', () => {
  const found = EXAMPLES.find(({ id }) => id === example.value);
  if (found) fill(found);
});

copy.addEventListener('click', async () => {
  const link = `${location.origin}${location.pathname}${toHash({ rule: rule.value, ...(withEvent.checked && { event: event.value }) })}`;
  const label = copy.querySelector('span')!;
  try {
    await navigator.clipboard.writeText(link);
    label.textContent = 'Link copied';
  } catch {
    // No clipboard: the address bar has the link instead.
    history.replaceState(null, '', link);
    label.textContent = 'Link is in the address bar';
  }
  window.setTimeout(() => (label.textContent = 'Copy link'), 2_500);
});

window.addEventListener('hashchange', open);
if (!open()) {
  // A browser puts back what was typed when the page is reloaded.
  if (rule.value.trim() !== '') {
    drawRule();
    drawEvent();
    run();
  } else {
    example.value = EXAMPLES[0].id;
    fill(EXAMPLES[0]);
  }
}
