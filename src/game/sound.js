// Audio synthesized locally. Only start in response to a user gesture.
export function soundscape() {
  let ctx,
    motor,
    gain,
    nextStep = 0,
    nextBird = 0;
  function start() {
    if (!window.AudioContext) return;
    ctx ??= new AudioContext();
    ctx.resume().catch(() => {});
    if (motor) return;
    motor = ctx.createOscillator();
    motor.type = 'triangle';
    gain = ctx.createGain();
    gain.gain.value = 0;
    motor.connect(gain).connect(ctx.destination);
    motor.start();
  }
  function note(freq, end, duration, volume, offset = 0) {
    const osc = ctx.createOscillator(),
      amp = ctx.createGain(),
      t = ctx.currentTime + offset;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(volume, t + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
  }
  function play({ driving, speed, moving, road, light, inside, running }) {
    if (!ctx) return;
    const t = ctx.currentTime;
    gain.gain.setTargetAtTime(driving ? 0.05 : 0, t, 0.08);
    motor.frequency.setTargetAtTime(48 + Math.abs(speed) * 6, t, 0.08);
    if (!driving && moving && t >= nextStep) {
      nextStep = t + (running ? 0.28 : 0.46);
      note(inside ? 142 : road ? 93 : 66, 44, 0.135, 0.05);
    }
    if (!inside && light > 0.5 && t > nextBird) {
      nextBird = t + 5 + Math.random() * 12;
      note(1800, 2900, 0.14, 0.008);
      note(2650, 1850, 0.2, 0.006, 0.19);
    }
  }
  function silence() {
    if (gain) gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  }
  return { start, play, silence };
}
