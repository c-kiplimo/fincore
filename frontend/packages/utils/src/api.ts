/**
 * API error structure matching backend
 */
export interface ApiError {
  code: string;
  message: string;
  field?: string;
}

/**
 * Extract error message from API response
 */
export function getErrorMessage(error: unknown): string {
  if (!error) return 'An unknown error occurred';

  // Axios error with response
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as any).response;

    if (response?.data?.meta?.errors?.length > 0) {
      return response.data.meta.errors[0].message;
    }

    if (response?.data?.message) {
      return response.data.message;
    }
  }

  // Error object with message
  if (error instanceof Error) {
    return error.message;
  }

  // String error
  if (typeof error === 'string') {
    return error;
  }

  return 'An unexpected error occurred';
}

/**
 * Extract all error messages from API response
 */
export function getErrorMessages(error: unknown): string[] {
  if (!error) return ['An unknown error occurred'];

  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as any).response;

    if (response?.data?.meta?.errors?.length > 0) {
      return response.data.meta.errors.map((e: ApiError) => e.message);
    }
  }

  return [getErrorMessage(error)];
}

/**
 * Check if error is a network error
 */
export function isNetworkError(error: unknown): boolean {
  if (typeof error === 'object' && error !== null) {
    const err = error as any;
    return err.message === 'Network Error' || err.code === 'ECONNABORTED' || !err.response;
  }
  return false;
}

/**
 * Check if error is an authentication error (401)
 */
export function isAuthError(error: unknown): boolean {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as any).response;
    return response?.status === 401;
  }
  return false;
}

/**
 * Check if error is a validation error (400)
 */
export function isValidationError(error: unknown): boolean {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as any).response;
    return response?.status === 400;
  }
  return false;
}

/**
 * Check if error is a not found error (404)
 */
export function isNotFoundError(error: unknown): boolean {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as any).response;
    return response?.status === 404;
  }
  return false;
}

/**
 * Check if error is a server error (500+)
 */
export function isServerError(error: unknown): boolean {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as any).response;
    return response?.status >= 500;
  }
  return false;
}
