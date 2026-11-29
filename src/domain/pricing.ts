import { Money } from './values';

const fourteenDays = 14 * 24 * 60 * 60 * 1000;

export interface PricingContext {
  readonly bookedAt: number;
  readonly performanceAt: number;
  readonly ticketPrices: readonly Money[];
}

export interface PricingPolicy {
  total(context: PricingContext): Money;
}

function totalAtPercent(prices: readonly Money[], percent: number): Money {
  return prices.reduce((total, price) => total.add(price.scalePercent(percent)), new Money(0));
}

export class StandardPricing implements PricingPolicy {
  total(context: PricingContext): Money {
    return totalAtPercent(context.ticketPrices, 100);
  }
}

export class EarlyBirdPricing implements PricingPolicy {
  total(context: PricingContext): Money {
    const qualifies = context.performanceAt - context.bookedAt >= fourteenDays;
    return totalAtPercent(context.ticketPrices, qualifies ? 80 : 100);
  }
}

export class GroupPricing implements PricingPolicy {
  total(context: PricingContext): Money {
    return totalAtPercent(context.ticketPrices, context.ticketPrices.length >= 5 ? 90 : 100);
  }
}
