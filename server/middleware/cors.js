const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function normalizeOrigin(rawValue) {
  const normalizedValue = rawValue.trim().replace(/\/+$/, '');
  let parsed;
  try {
    parsed = new URL(normalizedValue);
  } catch {
    throw new Error('CORS_ALLOWED_ORIGINS entries must be valid HTTP or HTTPS origins.');
  }

  if (
    !['http:', 'https:'].includes(parsed.protocol)
    || parsed.origin !== normalizedValue
    || parsed.username
    || parsed.password
  ) {
    throw new Error('CORS_ALLOWED_ORIGINS entries must be exact HTTP or HTTPS origins without paths or credentials.');
  }
  return parsed.origin;
}

export function getAllowedCorsOrigins(environment = process.env) {
  const configured = environment.CORS_ALLOWED_ORIGINS?.trim()
    || environment.FRONTEND_URL?.trim()
    || '';

  if (configured) {
    const origins = configured
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map(normalizeOrigin);

    return new Set(origins);
  }

  if (environment.NODE_ENV === 'production') {
    return new Set();
  }

  return new Set(DEFAULT_DEV_ORIGINS);
}

export function createCorsMiddleware(environment = process.env) {
  const allowedOrigins = getAllowedCorsOrigins(environment);

  return function corsMiddleware(request, response, next) {
    response.vary('Origin');

    const origin = request.get('origin');
    if (!origin) {
      return next();
    }

    if (!allowedOrigins.has(origin)) {
      return response.status(403).json({
        error: { message: 'Origin not allowed by CORS policy.' },
      });
    }

    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.setHeader('Access-Control-Max-Age', '86400');

    if (request.method === 'OPTIONS') {
      return response.status(204).end();
    }

    return next();
  };
}
