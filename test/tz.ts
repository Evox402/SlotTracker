// Fixed zone with DST so week tests are deterministic on any machine.
export default function setup() {
  process.env.TZ = 'Europe/Berlin';
}
