import { canMove } from './world-data.js';
export function walk(p, side, forward, distance, blocks) {
  const step = distance / (Math.hypot(side, forward) || 1);
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  const x = p.x + (side * c - forward * s) * step,
    z = p.z - (side * s + forward * c) * step;
  if (canMove(x, p.z, blocks)) p.x = x;
  if (canMove(p.x, z, blocks)) p.z = z;
}
export function carFits(car, blocks) {
  for (const along of [-1.26, 0, 1.26]) {
    const x = car.x + Math.sin(car.yaw) * along,
      z = car.z + Math.cos(car.yaw) * along;
    if (
      Math.abs(x) > 145 ||
      Math.abs(z) > 145 ||
      blocks.some(
        (o) =>
          Math.abs(x - o.x) < o.w / 2 + 0.99 &&
          Math.abs(z - o.z) < o.d / 2 + 0.99,
      )
    )
      return false;
  }
  return true;
}
export function drive(car, turn, pedal, dt, blocks) {
  const speed =
    Math.max(-5, Math.min(14, car.speed + pedal * 6 * dt)) *
    Math.exp(-dt * (pedal ? 0.18 : 2.7));
  const yaw =
    car.yaw - turn * dt * Math.max(-1.45, Math.min(1.45, speed * 0.32));
  const x = car.x - speed * dt * Math.sin(yaw),
    z = car.z - speed * dt * Math.cos(yaw);
  if (carFits({ x, z, yaw }, blocks)) Object.assign(car, { x, z, yaw, speed });
  else car.speed = 0;
}
