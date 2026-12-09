import { apiRequest } from './api.js';

export const REPORT_CATEGORIES = [
  'Electronics',
  'Personal items',
  'Clothing & accessories',
  'Other',
];

export async function fetchPublicReports({
  reportType = '',
  category = '',
  search = '',
  page = 1,
  limit = 12,
  signal,
} = {}) {
  const params = new URLSearchParams();
  if (reportType) params.set('reportType', reportType);
  if (category) params.set('category', category);
  if (search.trim()) params.set('search', search.trim());
  params.set('page', String(page));
  params.set('limit', String(limit));

  const response = await apiRequest(`/api/reports?${params.toString()}`, {
    method: 'GET',
    signal,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      error: {
        message: data?.error?.message || 'Unable to load public reports right now. Please try again.',
      },
    };
  }

  return {
    ok: true,
    status: response.status,
    data,
  };
}

export async function submitItemReport({ kind, payload, accessToken }) {
  const endpoint = kind === 'found' ? '/api/reports/found' : '/api/reports/lost';

  const response = await apiRequest(endpoint, {
    method: 'POST',
    accessToken,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      error: {
        message: data?.error?.message || 'Unable to submit your report right now. Please try again.',
        fields: data?.error?.fields || null,
      },
    };
  }

  return {
    ok: true,
    status: response.status,
    data,
  };
}
