// Decides whether an item can be replaced. The assistant explains this decision and cannot change it.

import { warrantyEndsOn } from './warranty.ts';

export interface OwnedItem {
  purchasedOn: string;
  warrantyMonths: number;
  replacedOn: string | null;
}

export type ReplacementDecision = { warrantyEndsOn: string; reason: string } & (
  | { eligible: true }
  | { eligible: false; code: 'warranty_ended' | 'already_replaced' }
);

export function replacementDecision(item: OwnedItem, today: string): ReplacementDecision {
  const endsOn = warrantyEndsOn(item.purchasedOn, item.warrantyMonths);
  if (item.replacedOn) {
    return {
      eligible: false, code: 'already_replaced', warrantyEndsOn: endsOn,
      reason: `This item was already replaced on ${item.replacedOn}, and each item can be replaced once.`,
    };
  }
  if (today > endsOn) {
    return {
      eligible: false, code: 'warranty_ended', warrantyEndsOn: endsOn, reason: `The warranty ended on ${endsOn}.`,
    };
  }
  return { eligible: true, warrantyEndsOn: endsOn, reason: `The item is under warranty until ${endsOn}.` };
}
