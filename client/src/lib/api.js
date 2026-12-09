const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') ?? '';

export let apiConfigError = null;

if (apiBaseUrl) {
  try {
    const parsedUrl = new URL(apiBaseUrl);
    if (
      !['http:', 'https:'].includes(parsedUrl.protocol)
      || parsedUrl.origin !== apiBaseUrl
    ) {
      apiConfigError = 'VITE_API_BASE_URL must be an HTTP or HTTPS origin without a path.';
    }
  } catch {
    apiConfigError = 'VITE_API_BASE_URL must be a valid HTTP or HTTPS origin.';
  }
}

export function buildApiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${apiBaseUrl}${normalizedPath}`;
}

export const apiUrl = buildApiUrl;

export function apiRequest(path, { accessToken, headers, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  if (accessToken) requestHeaders.set('Authorization', `Bearer ${accessToken}`);

  return fetch(buildApiUrl(path), {
    ...options,
    headers: requestHeaders,
  });
}
