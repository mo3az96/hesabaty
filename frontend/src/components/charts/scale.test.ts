import { expect, it } from 'vitest';

import { nearest, ticks } from './scale';

it.each([
  [0, 9400, [0, 5000, 10000]],
  [0, 0, [0, 1]],
  [500, 500, [0, 200, 400, 600]],
  [48000, 52000, [48000, 50000, 52000]],
  [-3000, 4000, [-5000, 0, 5000]],
])('covers %d to %d with round steps', (min, max, steps) => expect(ticks(min, max)).toEqual(steps));

it('finds the point under the finger', () => expect(nearest([0, 0.4, 1], 0.6)).toBe(1));
