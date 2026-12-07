import type { AxiosInstance } from 'axios';
import type {
  Wallet,
  Individual,
  Transfer,
  CreateWalletRequest,
  TopUpRequest,
  TransferRequest,
  ConversionRequest,
  WalletPaymentRequest,
  RegisterIndividualRequest,
  WithdrawRequest,
  Payout,
} from '@fincore/types';
import { withIdempotency } from './client';
import { toIndividual, toTransfer, toWallet } from './normalize';

/**
 * Wallets API Client
 */
export class WalletsApi {
  constructor(private client: AxiosInstance) {}

  // Individuals
  async registerIndividual(data: RegisterIndividualRequest): Promise<Individual> {
    const response = await this.client.post<Individual>('/v1/individuals', { payload: data });
    return toIndividual(response.data);
  }

  async getIndividual(individualId: string): Promise<Individual> {
    const response = await this.client.get<Individual>(`/v1/individuals/${individualId}`);
    return toIndividual(response.data);
  }

  // Wallets
  async openWallet(individualId: string, data: CreateWalletRequest): Promise<Wallet> {
    const response = await this.client.post<Wallet>(
      `/v1/individuals/${individualId}/wallets`,
      { payload: data }
    );
    return toWallet(response.data);
  }

  async getWallet(walletId: string): Promise<Wallet> {
    const response = await this.client.get<Wallet>(`/v1/wallets/${walletId}`);
    return toWallet(response.data);
  }

  async listWallets(individualId: string): Promise<Wallet[]> {
    const response = await this.client.get<Wallet[]>(`/v1/individuals/${individualId}/wallets`);
    return response.data.map(toWallet);
  }

  async getTransferHistory(walletId: string): Promise<Transfer[]> {
    const response = await this.client.get<Transfer[]>(`/v1/wallets/${walletId}/transfers`);
    return response.data.map(toTransfer);
  }

  // Operations
  async topUp(walletId: string, data: TopUpRequest): Promise<Transfer> {
    const response = await this.client.post<Transfer>(
      `/v1/wallets/${walletId}/top-ups`,
      { payload: data },
      withIdempotency()
    );
    return toTransfer(response.data);
  }

  async transfer(data: TransferRequest): Promise<Transfer> {
    const response = await this.client.post<Transfer>(
      '/v1/transfers',
      { payload: data },
      withIdempotency()
    );
    return toTransfer(response.data);
  }

  async convert(data: ConversionRequest): Promise<Transfer> {
    const response = await this.client.post<Transfer>(
      '/v1/conversions',
      { payload: data },
      withIdempotency()
    );
    return toTransfer(response.data);
  }

  async payMerchant(data: WalletPaymentRequest): Promise<Transfer> {
    const response = await this.client.post<Transfer>(
      '/v1/wallet-payments',
      { payload: data },
      withIdempotency()
    );
    return toTransfer(response.data);
  }

  /** Move money out of a wallet to a bank or mobile-money account (payout saga). */
  async withdraw(walletId: string, data: WithdrawRequest): Promise<Payout> {
    const response = await this.client.post<Payout>(
      '/v1/payouts',
      {
        payload: {
          beneficiaryType: 'WALLET',
          beneficiaryId: walletId,
          amountMinor: data.amountMinor,
          destinationType: data.destinationType,
          destinationAccount: data.destinationAccount,
        },
      },
      withIdempotency()
    );
    return response.data;
  }
}
