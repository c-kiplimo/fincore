import type { AxiosInstance } from 'axios';
import type {
  Payout,
  CreatePayoutRequest,
} from '@fincore/types';
import { withIdempotency, paginate } from './client';

export interface ListPayoutsParams {
  page?: number;
  pageSize?: number;
  status?: string;
  beneficiaryId?: string;
}

/**
 * Payouts API Client
 * All payout-related endpoints
 */
export class PayoutsApi {
  constructor(private client: AxiosInstance) {}

  /**
   * Create a new payout
   */
  async createPayout(data: CreatePayoutRequest): Promise<Payout> {
    const response = await this.client.post<Payout>(
      '/v1/payouts',
      { payload: data },
      withIdempotency()
    );
    return response.data;
  }

  /**
   * Get payout by ID
   */
  async getPayout(id: string): Promise<Payout> {
    const response = await this.client.get<Payout>(`/v1/payouts/${id}`);
    return response.data;
  }

  /**
   * List payouts with pagination
   * Transforms response.data to response.items for component compatibility
   */
  async listPayouts(
    params?: ListPayoutsParams
  ): Promise<{ items: Payout[]; meta: any }> {
    const { page, pageSize, status, beneficiaryId } = params ?? {};
    // The backend lists every payout for a beneficiary; filter and page on the client.
    const response = await this.client.get<Payout[]>('/v1/payouts', { params: { beneficiaryId } });
    const items = (response.data ?? []).filter((p) => !status || p.status === status);
    const paged = paginate(items, page, pageSize);
    return { items: paged.data, meta: paged.meta };
  }

  /**
   * Retry a failed payout
   */
  async retryPayout(id: string): Promise<Payout> {
    const response = await this.client.post<Payout>(
      `/v1/payouts/${id}/retry`,
      {},
      withIdempotency()
    );
    return response.data;
  }
}
