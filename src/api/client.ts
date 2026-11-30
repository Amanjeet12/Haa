import NetInfo from '@react-native-community/netinfo';
import Toast from 'react-native-toast-message';

import { appConfig } from '../config/app';
import { notifySessionExpired } from './sessionExpiry';
import { logRoute } from '../services/activityLog';

let lastOfflineNoticeAt = 0;

function showOfflineNotice() {
  const now = Date.now();
  if (now - lastOfflineNoticeAt < 3_000) return;
  lastOfflineNoticeAt = now;

  const message =
    'No internet connection. Please check your network and try again.';
  Toast.show({
    type: 'error',
    text1: 'No internet connection',
    text2: message,
  });
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly payload?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = RequestInit & {
  timeoutMs?: number;
};

export async function apiRequest<T>(
  url: string,
  options: RequestOptions = {},
): Promise<T> {
  const networkState = await NetInfo.fetch();
  if (
    networkState.isConnected === false ||
    networkState.isInternetReachable === false
  ) {
    logRoute(options.method ?? 'GET', url, 'offline');
    showOfflineNotice();
    throw new ApiError('No internet connection.', 0);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? appConfig.apiTimeoutMs,
  );

  try {
    if (__DEV__) {
      console.log('[API request]', {
        url,
        method: options.method ?? 'GET',
        body: options.body,
      });
    }

    const isFormData =
      typeof FormData !== 'undefined' && options.body instanceof FormData;
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...options.headers,
      },
    });

    const contentType = response.headers.get('content-type');
    const payload = contentType?.includes('application/json')
      ? await response.json()
      : await response.text();

    if (__DEV__) {
      console.log('[API response]', {
        url,
        status: response.status,
        ok: response.ok,
        body: payload,
      });
    }

    if (!response.ok) {
      notifySessionExpired(response.status, payload);
      const responseMessage =
        typeof payload === 'object' && payload !== null && 'msg' in payload
          ? payload.msg
          : undefined;
      throw new ApiError(
        typeof responseMessage === 'string' && responseMessage.trim()
          ? responseMessage
          : 'The request could not be completed.',
        response.status,
        payload,
      );
    }

    return payload as T;
  } catch (error) {
    if (__DEV__) {
      console.error('[API error]', { url, error });
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}
