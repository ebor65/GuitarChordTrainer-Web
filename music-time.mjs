// Integer ticks are measured from the first downbeat. 96 divides straight,
// triplet, and 2:1 swing positions without rounding on all supported grids.
export const ticksPerQuarter = 96;

export function meterTicks(name) {
  const match = /^([1-9]\d?)\/(1|2|4|8|16|32)$/.exec(name);
  if (!match || Number(match[1]) > 32) throw new Error("Use a meter such as 4/4 or 6/8.");
  const numerator = Number(match[1]);
  const denominator = Number(match[2]);
  const unit = 4 * ticksPerQuarter / denominator;
  const pulses = denominator === 8 && numerator >= 6 && numerator % 3 === 0 ? 3 : 1;
  return { bar: unit * numerator, pulse: unit * pulses };
}

export const quarterBpm = (bpm, grid) => bpm * meterTicks(grid.name).pulse / ticksPerQuarter;

export function readQuarterTicks(input) {
  const match = /^((?:\d+(?:\.\d+)?|\.\d+))(?:\/([1-9]\d*))?$/.exec(String(input).trim());
  const ticks = match ? Number(match[1]) * ticksPerQuarter / Number(match[2] ?? 1) : NaN;
  if (!Number.isSafeInteger(ticks)) throw new Error("Use a whole, decimal, or fractional number of quarters on the 96-tick grid.");
  return ticks;
}

function preceding(list, value, key) {
  let left = 0;
  let right = list.length;
  while (left + 1 < right) {
    const middle = (left + right) >> 1;
    if (list[middle][key] <= value) left = middle;
    else right = middle;
  }
  return list[left];
}

export class TempoMap {
  constructor(map) {
    let seconds = 0;
    this.points = map.map(({ tick, bpm }, index) => {
      if (index) seconds += (tick - map[index - 1].tick) * 60 / (map[index - 1].bpm * ticksPerQuarter);
      return { tick, bpm, seconds };
    });
  }

  secondsAt(tick) {
    const point = preceding(this.points, tick, "tick");
    return point.seconds + (tick - point.tick) * 60 / (point.bpm * ticksPerQuarter);
  }

  tickAt(seconds) {
    const point = preceding(this.points, seconds, "seconds");
    return point.tick + (seconds - point.seconds) * point.bpm * ticksPerQuarter / 60;
  }
}

export function barMap(end, meters) {
  const bars = [];
  let tick = 0;
  let index = 0;
  while (tick < end) {
    if (meters[index + 1]?.tick === tick) index++;
    const { meter } = meters[index];
    const { bar, pulse } = meterTicks(meter);
    if ((meters[index + 1]?.tick ?? Infinity) < tick + bar) throw new Error("Meter changes must start on a bar boundary.");
    bars.push({ tick, end: Math.min(tick + bar, end), pulse, meter });
    tick += bar;
  }
  return bars;
}

export const barAt = (bars, tick) => preceding(bars, tick, "tick");
