import type { AxiosInstance } from 'axios';
import type {
  PaymentIntent,
  CreatePaymentRequest,
  RefundRequest,
  PaginatedResponse,
} from '@fincore/types';
import { withIdempotency, paginate } from './client';

export interface ListPaymentsParams {
  page?: number;
  pageSize?: number;
  status?: string;
  merchantId?: string;
  startDate?: string;
  endDate?: string;
}

/**
 * Payments API Client
 * All payment-related endpoints
 */
export class PaymentsApi {
  constructor(private client: AxiosInstance) {}

  /**
   * Create a new payment intent (authorization)
   */
  async createPaymentIntent(data: CreatePaymentRequest): Promise<PaymentIntent> {
    const response = await this.client.post<PaymentIntent>(
      '/v1/payment-intents',
      data,
      withIdempotency()
    );
    return response.data;
  }

  /**
   * Get payment intent by ID
   */
  async getPaymentIntent(id: string): Promise<PaymentIntent> {
    const response = await this.client.get<PaymentIntent>(
      `/v1/payment-intents/${id}`
    );
    return response.data;
  }

  /**
   * List payment intents with pagination
   */
  async listPaymentIntents(
    params?: ListPaymentsParams
  ): Promise<PaginatedResponse<PaymentIntent>> {
    const { page, pageSize, status, startDate, endDate, merchantId } = params ?? {};
    // The backend lists every intent for a merchant; filter and page on the client.
    const response = await this.client.get<PaymentIntent[]>('/v1/payment-intents', {
      params: { merchantId },
    });
    const items = (response.data ?? []).filter(
      (p) =>
        (!status || p.status === status) &&
        // Compare calendar days so an endDate of today still includes today's payments.
        (!startDate || p.createdAt.slice(0, 10) >= startDate.slice(0, 10)) &&
        (!endDate || p.createdAt.slice(0, 10) <= endDate.slice(0, 10))
    );
    return paginate(items, page, pageSize);
  }

  /**
   * Capture an authorized payment
   */
  async capturePayment(id: string): Promise<PaymentIntent> {
    const response = await this.client.post<PaymentIntent>(
      `/v1/payment-intents/${id}/capture`,
      {},
      withIdempotency()
    );
    return response.data;
  }

  /**
   * Cancel an authorized payment
   */
  async cancelPayment(id: string): Promise<PaymentIntent> {
    const response = await this.client.post<PaymentIntent>(
      `/v1/payment-intents/${id}/cancel`,
      {},
      withIdempotency()
    );
    return response.data;
  }

  /**
   * Refund a captured payment (full or partial)
   */
  async refundPayment(
    id: string,
    data?: RefundRequest
  ): Promise<PaymentIntent> {
    const response = await this.client.post<PaymentIntent>(
      `/v1/payment-intents/${id}/refund`,
      data || {},
      withIdempotency()
    );
    return response.data;
  }
}
