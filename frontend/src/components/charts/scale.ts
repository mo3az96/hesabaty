/** Drawing only: amounts become numbers here and never go back. */
export function ticks(min: number, max: number, about = 3): number[] {
  if (min === max) {
    if (max === 0) return [0, 1];
    [min, max] = [Math.min(0, min), Math.max(0, max)];
  }
  const rough = (max - min) / about;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const first = Math.floor(min / step);
  const last = Math.ceil(max / step);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** The nearest item to a place along the chart, both from 0 to 1. */
export function nearest(places: number[], at: number): number {
  return places.reduce(
    (best, place, i) => (Math.abs(place - at) < Math.abs(places[best]! - at) ? i : best),
    0,
  );
}
