import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorResponse } from './api-error.model';

export function getApiErrorMessage(error: unknown, fallbackMessage: string): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallbackMessage;
  }

  if (typeof error.error === 'string' && error.error.trim().length > 0) {
    return error.error;
  }

  if (isApiErrorResponse(error.error) && error.error.message) {
    return error.error.message;
  }

  return fallbackMessage;
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  return typeof value === 'object' && value !== null;
}
