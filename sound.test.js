import test from 'node:test';
import assert from 'node:assert/strict';
import {SAMPLE_RATE, synthesizeSound, soundCues, createSoundMixer, playSound, playSounds} from './sound.js';

test('all original cues are finite, smoothly ended, and below peak headroom', () => {
  const names = ['spit','spitLow','spitHigh','burst','fan','rain','hit','block','clash','jump','takeoff','dry','charge','ko','round','roundEnd','select','win'];
  const signatures = new Set();
  for (const name of names) {
    const clip = synthesizeSound(name);
    assert.ok(clip.length >= SAMPLE_RATE*.06 && clip.length <= SAMPLE_RATE);
    let peak = 0, sum = 0;
    for (const sample of clip) {
      assert.ok(Number.isFinite(sample), name);
      peak = Math.max(peak, Math.abs(sample));
      sum += sample * sample;
    }
    assert.ok(peak <= .880001 && peak > .04, name);
    assert.ok(Math.sqrt(sum / clip.length) > .009, name);
    assert.ok(Math.abs(clip[0]) < 1e-7 && Math.abs(clip.at(-1)) < 1e-7, name);
    const signature = [...clip.filter((x, i) => i % 137 === 0)].join();
    assert.ok(!signatures.has(signature), name);
    signatures.add(signature);
  }
  assert.equal(synthesizeSound('unknown').length, 0);
  assert.deepEqual(synthesizeSound('spit'), synthesizeSound('spit'));
});

test('dense simultaneous combat sounds are reduced and projectile variants separated', () => {
  const events = [
    {type:'attack'}, {type:'spit',kind:'high'}, {type:'spit',kind:'low'},
    {type:'hit'}, {type:'hit'}, {type:'block'}, {type:'clash'},
  ];
  assert.deepEqual(soundCues(events), ['hit','block','clash','spitHigh']);
  assert.deepEqual(soundCues([{type:'hit'}, {type:'ko'}, {type:'win'}, {type:'clash'}]), ['ko','win']);
  assert.deepEqual(soundCues([{type:'spit',kind:'normal'}, {type:'spit',kind:'low'}, {type:'spit',kind:'high'}]), ['spit','spitLow','spitHigh']);
  assert.deepEqual(soundCues([{type:'spit',kind:'burst'}, {type:'spit',kind:'fan'}, {type:'spit',kind:'rain'}]), ['burst','fan','rain']);
  assert.deepEqual(soundCues([{type:'special',kind:'burst'}, {type:'special',kind:'fan'}, {type:'special',kind:'rain'}, {type:'spit',kind:'rain'}]), ['burst','fan','rain']);
  assert.deepEqual(soundCues([{type:'jump'},{type:'nometer'},{type:'dry'}]), ['takeoff','dry']);
  assert.deepEqual(soundCues(['fan','rain','takeoff','burst','fan','rain']), ['fan','rain','takeoff','burst']);
  assert.deepEqual(soundCues(['jump','attack','spit','spit']), ['jump','spit']);
  assert.equal(playSound('spit'), false);
  playSounds(events);
});

function audioMock() {
  const param = () => ({
    value: 0, cancelScheduledValues(){}, setValueAtTime(v){this.value=v;},
    linearRampToValueAtTime(v){this.value=v;},
  });
  const node = () => ({connect(){}, disconnect(){}});
  const sources = [], buffers = [];
  const ctx = {
    currentTime: 1, destination: node(),
    createGain(){return {...node(),gain:param()};},
    createDynamicsCompressor(){return {...node(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()};},
    createBuffer(ch,n,rate) {
      const channel = new Float32Array(n);
      const b = {getChannelData(){return channel;}, rate};
      buffers.push(b);return b;
    },
    createBufferSource(){
      const src = {...node(),playbackRate:param(),start(at){this.startAt=at;},stop(at){this.stopAt=at;}};
      sources.push(src);return src;
    },
  };
  return {ctx,sources,buffers};
}
test('mixer is muted initially and throttles rapid variants with reusable buffers', () => {
  const {ctx,sources,buffers} = audioMock();
  const mixer = createSoundMixer(ctx);
  assert.equal(mixer.play('spit'),false);
  assert.equal(sources.length,0);
  assert.equal(mixer.setEnabled(true),true);
  assert.ok(mixer.play('spit'));
  ctx.currentTime += .01;
  assert.equal(mixer.play('spitHigh'),false);
  ctx.currentTime += .06;
  assert.ok(mixer.play('spit'));
  assert.equal(buffers.length,1);
  assert.equal(sources[0].buffer,sources[1].buffer);
  assert.notEqual(sources[0].playbackRate.value,sources[1].playbackRate.value);
  sources[0].onended();
  ctx.currentTime += .06;
  assert.ok(mixer.play('spitHigh'));
  assert.ok(mixer.play('hit'));
  assert.ok(mixer.play('win', .32));
  assert.equal(mixer.setEnabled(false),false);
  assert.ok(sources.at(-1).startAt > sources.at(-1).stopAt);
  assert.equal(mixer.play('hit'),false);
  assert.equal(sources[0].stopAt,undefined);
  assert.ok(sources.slice(1).every(s => Math.abs(s.stopAt - (ctx.currentTime + .012)) < 1e-7));
});

test('one rain cue covers staggered projectile launches and dense action reserves match-result voices', () => {
  const {ctx,sources} = audioMock();
  const mixer = createSoundMixer(ctx);
  mixer.setEnabled(true);
  assert.equal(mixer.play('rain'),true);
  ctx.currentTime += .075;
  for (let i=0; i<4; i++) assert.equal(mixer.play('rain'),false);
  assert.ok(mixer.play('burst'));
  assert.ok(mixer.play('fan'));
  assert.ok(mixer.play('takeoff'));
  assert.ok(mixer.play('hit'));
  assert.equal(mixer.play('block'), false);
  assert.equal(sources.length,5);
  assert.ok(mixer.play('ko'));
  assert.ok(mixer.play('win',.32));
  assert.equal(sources.length,7);
  assert.equal(mixer.play('round'),false);
  sources[0].onended();
  assert.equal(mixer.play('block'),false);
  sources[1].onended();
  sources[2].onended();
  ctx.currentTime += .45;
  assert.ok(mixer.play('rain'));
  assert.equal(sources.length,8);
});
