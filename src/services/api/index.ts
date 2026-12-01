import { createRestApiClient } from './apiClient';
import { mockApiAdapter } from '@/services/mock/mockAdapter';
import type { ApiClientContract } from '@/types/api';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';
const useMockEnv = (import.meta.env.VITE_USE_MOCK_DATA as string | undefined)?.trim();

export const isMockDataMode =
  useMockEnv === 'true' || !apiBaseUrl;

export const apiService: ApiClientContract = isMockDataMode
  ? mockApiAdapter
  : createRestApiClient(apiBaseUrl);

export const apiConfigSummary = {
  isMockDataMode,
  apiBaseUrl: apiBaseUrl || null,
};
