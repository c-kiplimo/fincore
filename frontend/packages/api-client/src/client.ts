import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { v4 as uuidv4 } from 'uuid';

/**
 * Base API Client Configuration
 */
export interface ApiClientConfig {
  baseURL: string;
  getAccessToken?: () => Promise<string | null>;
  onUnauthorized?: () => void;
}

/**
 * Creates a configured Axios instance for API communication
 */
export function createApiClient(config: ApiClientConfig): AxiosInstance {
  const { baseURL, getAccessToken, onUnauthorized } = config;

  const client = axios.create({
    baseURL,
    headers: {
      'Content-Type': 'application/json',
    },
    timeout: 30000, // 30 seconds
  });

  // Request interceptor: Add JWT token
  client.interceptors.request.use(
    async (requestConfig) => {
      if (getAccessToken) {
        const token = await getAccessToken();
        if (token) {
          requestConfig.headers.Authorization = `Bearer ${token}`;
        }
      }
      return requestConfig;
    },
    (error) => Promise.reject(error)
  );

  // Response interceptor: unwrap the platform envelope and normalise errors.
  // Every backend response is `{ meta, payload }`; callers only want the payload.
  client.interceptors.response.use(
    (response) => {
      if (isEnvelope(response.data)) {
        response.data = response.data.payload;
      }
      return response;
    },
    (error) => {
      if (error.response?.status === 401 && onUnauthorized) {
        onUnauthorized();
      }
      const errors = error.response?.data?.meta?.errors;
      if (Array.isArray(errors) && errors.length > 0) {
        error.message = errors.map((e: { message?: string }) => e.message).filter(Boolean).join('; ') || error.message;
        error.code = errors[0].code ?? error.code;
      }
      return Promise.reject(error);
    }
  );

  return client;
}

/**
 * Generates a unique idempotency key for money-moving operations
 */
export function generateIdempotencyKey(): string {
  return uuidv4();
}

/**
 * Helper function to add idempotency key to request config
 */
export function withIdempotency(
  config?: AxiosRequestConfig
): AxiosRequestConfig {
  return {
    ...config,
    headers: {
      ...config?.headers,
      'Idempotency-Key': generateIdempotencyKey(),
    },
  };
}

function isEnvelope(data: unknown): data is { meta: unknown; payload: unknown } {
  return typeof data === 'object' && data !== null && 'meta' in data && 'payload' in data;
}

/**
 * The backend returns full lists; page them client-side so screens keep a paginated shape.
 */
export function paginate<T>(
  items: T[],
  page = 1,
  pageSize = 20
): { data: T[]; meta: { page: number; pageSize: number; total: number; totalPages: number } } {
  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    data: items.slice(start, start + pageSize),
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}
