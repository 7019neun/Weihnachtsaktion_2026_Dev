// A soundtrack restarts at the exact sample it stopped at (soundtrack.cue, play / enter with offset).
import assert from 'node:assert/strict'; import { test } from 'node:test';
import { OfflineAudioContext } from 'node-web-audio-api';
import { AudioEngine } from '../src/index.js';

const SR = 48000, N = SR * 2;   // a 2 s loop whose every sample says where it is: value = index / N
test('cue: the sample a soundtrack is at; play({ offset: cue }) starts exactly there', async () => {
  const ctx = new OfflineAudioContext(1, SR * 4, SR);
  const a = new AudioEngine({ context: ctx, limiter: false, dropWhenSuspended: false });
  const buf = ctx.createBuffer(1, N, SR), d = buf.getChannelData(0);
  for (let i = 0; i < N; i++) d[i] = i / N;
  await a.preload({ name: 's', layers: [], fx: [], stingers: [] });
  // feed the layer directly (no files in this test)
  const st = a.scenes.get('s').soundtrack;
  st.layers = [{ index: 0, name: 'base', volume: 1, on: true, buffer: buf, info: null }];
  st.duration = 2; st.ready = true;
  let cue = null;
  const at = (t, fn) => ctx.suspend(t).then(() => { fn(); return ctx.resume(); });
  at(0.5, () => st.play({ layers: [0] }));
  at(1.5, () => { cue = st.cue; st.stop({ fade: 0 }); });
  at(2.5, () => st.play({ layers: [0], offset: cue }));
  const x = (await ctx.startRendering()).getChannelData(0);
  assert.ok(cue && cue.sampleRate === SR);
  assert.ok(Math.abs(cue.seconds - 1.0) < 0.05, `stopped about 1 s into the loop (start latency included) (${cue.seconds})`);
  // the first sample of the restart holds the cue's sample
  const i0 = x.findIndex((v, i) => i > 2.5 * SR && v > 0);
  assert.ok(Math.abs(x[i0] * N - cue.sample) <= 1, `restarted at sample ${Math.round(x[i0] * N)}, cue ${cue.sample}`);
  // and it runs on from there: 0.25 s later the loop is 0.25 s further
  assert.ok(Math.abs(x[i0 + SR / 4] * N - (cue.sample + SR / 4)) <= 1);
});
