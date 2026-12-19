// Swap two physical positions without changing memory IDs or viewer order.
// The floral-shirt and red-necklace portraits have similar poses; place them
// on opposite walls by exchanging the latter with the bouquet frame.
export function roomFrameSlot(index) {
  if (index === 4) return 5;
  if (index === 5) return 4;
  return index;
}

// Exchange the physical locations of memory-15 and memory-16 in the hall.
export function hallFrameSlot(index) {
  if (index === 14) return 15;
  if (index === 15) return 14;
  return index;
}

// Each side has one bay by the entrance, then six bays after the bedroom.
// Leave room for the widest photo (2.6 m), moulding, filigree and arch trim.
export function birthdayBays(door) {
  const first = door.z1 + 2.75;
  const after = door.z0 - 2.55;
  const frames = [first, ...Array.from({ length: 6 }, (_, i) => after - 4 * i)];
  const candles = [door.z1 + 0.75, door.z0 - 0.65];
  for (let i = 2; i < frames.length; ++i) candles.push((frames[i - 1] + frames[i]) / 2);
  return { frames, candles };
}
