export class Money {
  constructor(readonly cents: number) {
    if (!Number.isSafeInteger(cents) || cents < 0) {
      throw new RangeError('Money requires non-negative safe integer cents');
    }
    Object.freeze(this);
  }

  add(other: Money): Money {
    return new Money(this.cents + other.cents);
  }

  subtract(other: Money): Money {
    return new Money(this.cents - other.cents);
  }

  scalePercent(percent: number): Money {
    if (!Number.isSafeInteger(percent) || percent < 0) {
      throw new RangeError('Percentage must be a non-negative safe integer');
    }
    return new Money(Number((BigInt(this.cents) * BigInt(percent) + 50n) / 100n));
  }
}

export class SeatId {
  constructor(
    readonly section: string,
    readonly row: string,
    readonly number: number,
  ) {
    if (!/^[A-Z]{2,4}$/.test(section) || !/^[A-Z]$/.test(row)
      || !Number.isInteger(number) || number < 1 || number > 99) {
      throw new RangeError('Invalid seat identifier');
    }
    Object.freeze(this);
  }

  static parse(text: string): SeatId {
    const parts = /^([A-Z]{2,4})-([A-Z])([1-9][0-9]?)$/.exec(text);
    if (!parts) throw new RangeError('Invalid seat identifier');
    return new SeatId(parts[1], parts[2], Number(parts[3]));
  }

  equals(other: SeatId): boolean {
    return this.section === other.section && this.row === other.row && this.number === other.number;
  }

  toString(): string {
    return `${this.section}-${this.row}${this.number}`;
  }
}
