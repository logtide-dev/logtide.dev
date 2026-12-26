/** The text of a link: after the #, which browsers do not send to the server. */
export interface Shared {
  rule: string;
  event?: string;
}

export function toHash({ rule, event }: Shared): string {
  const bytes = new TextEncoder().encode(JSON.stringify(event === undefined ? { rule } : { rule, event }));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `#s=${btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`;
}

/** null when the hash is not one of ours, or was cut on the way. */
export function fromHash(hash: string): Shared | null {
  if (!hash.startsWith('#s=')) return null;
  try {
    const binary = atob(hash.slice(3).replaceAll('-', '+').replaceAll('_', '/'));
    const value = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
    if (typeof value?.rule !== 'string') return null;
    return { rule: value.rule, ...(typeof value.event === 'string' && { event: value.event }) };
  } catch {
    return null;
  }
}
