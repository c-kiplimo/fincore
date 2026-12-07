import type { Individual, Merchant, Transfer, Wallet } from '@fincore/types';

/**
 * The backend names identifiers after the resource (walletId, merchantId, ...) and reports a wallet's
 * spendable balance as availableMinor. Screens use a uniform `id` / `balanceMinor`, so map at the edge.
 */
type Raw = Record<string, any>;

export function toWallet(raw: Raw): Wallet {
  return {
    ...raw,
    id: raw.walletId ?? raw.id,
    status: raw.status ?? 'ACTIVE',
    balanceMinor: raw.availableMinor ?? raw.balanceMinor ?? 0,
  } as Wallet;
}

export function toIndividual(raw: Raw): Individual {
  return { ...raw, id: raw.individualId ?? raw.id } as Individual;
}

export function toTransfer(raw: Raw): Transfer {
  return { ...raw, id: raw.transferId ?? raw.id } as Transfer;
}

export function toMerchant(raw: Raw): Merchant {
  return {
    ...raw,
    id: raw.merchantId ?? raw.id,
    currency: raw.settlementCurrency ?? raw.currency,
  } as Merchant;
}
