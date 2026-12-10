// A DST-observing zone, so week tests are the same on every machine.
export default function setup() {
  process.env.TZ = 'Europe/Berlin';
}
