/** A piece of text and the class it is drawn with. Joined, the pieces are the text again. */
export type Token = [text: string, className: string];

const LONGEST = 60_000;

const VALUE = /("(?:[^"\\]|\\.)*"?|'(?:[^']|'')*'?)|(\s#.*$|^#.*$)|([[\]{},])/g;
const NUMBER = /^-?\d+(\.\d+)?([smhdwMy]|e[+-]?\d+)?$/;
const WORD = /^(true|false|null|yes|no|~)$/i;
const OPERATOR = /^(and|or|not|of|all|them|by|near|\d+|count|min|max|avg|sum|\||[<>=]+)$/i;

const plain = (text: string): Token[] => {
  const [, before, word, after] = /^(\s*)(.*?)(\s*)$/s.exec(text)!;
  const className = word === '' ? '' : NUMBER.test(word) || WORD.test(word) ? 'tk-number' : /^[|>][+-]?\d*$/.test(word) ? 'tk-op' : 'tk-string';
  return [[before, ''], [word, className], [after, '']];
};

function yamlValue(text: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  for (const match of text.matchAll(VALUE)) {
    out.push(...plain(text.slice(at, match.index)));
    out.push([match[0], match[1] !== undefined ? 'tk-string' : match[2] !== undefined ? 'tk-comment' : 'tk-mark']);
    at = match.index + match[0].length;
  }
  out.push(...plain(text.slice(at)));
  return out;
}

/** The words of a condition: operators apart from the names of selections. */
export function condition(text: string): Token[] {
  return text.split(/(\s+|[()])/).map((part) => [part, /^[()]$/.test(part) ? 'tk-mark' : OPERATOR.test(part) ? 'tk-op' : part.trim() ? 'tk-name' : '']);
}

/** A field with its modifiers, such as CommandLine|contains|all. */
export function fieldKey(text: string): Token[] {
  const [name, ...modifiers] = text.split('|');
  return [[name, 'tk-key'], ...modifiers.flatMap((m): Token[] => [['|', 'tk-mark'], [m, 'tk-op']])];
}

/** Good enough for rules; it does not follow every corner of YAML. */
export function yaml(text: string): Token[] {
  const out: Token[] = [];
  text.split('\n').forEach((line, i) => {
    if (i > 0) out.push(['\n', '']);
    if (/^\s*#/.test(line)) return out.push([line, 'tk-comment']);
    if (/^(---|\.\.\.)\s*$/.test(line)) return out.push([line, 'tk-mark']);
    const [, indent, dashes, rest] = /^(\s*)((?:-\s+|-$)*)(.*)$/s.exec(line)!;
    out.push([indent, ''], [dashes, 'tk-mark']);
    const pair = /^("[^"]*"|'[^']*'|[^\s"'#[\]{}][^:#]*?|[^\s"'#[\]{}][^#]*?)(\s*:)(?=\s|$)(.*)$/s.exec(rest);
    if (!pair) return out.push(...yamlValue(rest));
    out.push(...fieldKey(pair[1]), [pair[2], 'tk-mark']);
    const isCondition = pair[1] === 'condition' && !/^\s*[[{|>'"]/.test(pair[3]);
    out.push(...(isCondition ? condition(pair[3]) : yamlValue(pair[3])));
  });
  return out.filter(([part]) => part !== '');
}

export function json(text: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  for (const match of text.matchAll(/("(?:[^"\\\n]|\\.)*"?)(\s*:)?|(-?\d[\d.eE+-]*|\b(?:true|false|null)\b)|([[\]{},:])/g)) {
    out.push([text.slice(at, match.index), '']);
    if (match[1] !== undefined) out.push([match[1], match[2] ? 'tk-key' : 'tk-string'], [match[2] ?? '', 'tk-mark']);
    else out.push([match[0], match[3] !== undefined ? 'tk-number' : 'tk-mark']);
    at = match.index + match[0].length;
  }
  out.push([text.slice(at), '']);
  return out.filter(([part]) => part !== '');
}

export function nodes(tokens: Token[]): Array<Node | string> {
  return tokens.map(([text, className]) => {
    if (!className) return text;
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    return span;
  });
}

/**
 * Colours what is typed: a copy of the text lies under the textarea, whose own
 * letters are transparent. Returns the function that redraws it.
 */
export function colour(area: HTMLTextAreaElement, read: (text: string) => Token[]): () => void {
  const layer = area.parentElement!.querySelector<HTMLElement>('.code-layer')!;
  const code = layer.firstElementChild as HTMLElement;
  const follow = () => (code.style.transform = `translate(${-area.scrollLeft}px, ${-area.scrollTop}px)`);
  const draw = () => {
    const short = area.value.length <= LONGEST;
    area.classList.toggle('is-coloured', short);
    code.replaceChildren(...(short ? nodes(read(area.value)) : []));
    follow();
  };
  area.addEventListener('scroll', follow, { passive: true });
  area.addEventListener('input', draw);
  return draw;
}
