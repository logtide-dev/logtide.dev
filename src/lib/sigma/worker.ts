import { evaluate } from './evaluate';

// A slow regular expression cannot be stopped from inside: the page ends this
// worker when it does not answer in time.
self.onmessage = ({ data }: MessageEvent<{ id: number; rule: string; event: string }>) => {
  self.postMessage({ id: data.id, report: evaluate(data.rule, data.event) });
};
self.postMessage('ready');
