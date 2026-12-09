import { createSupabaseClient, createUserSupabaseClient } from '../config/supabase.js';

function unauthorized(response) {
  return response.status(401).json({
    error: { message: 'A valid Supabase access token is required.' },
  });
}

export async function requireAuth(request, response, next) {
  const authorization = request.get('authorization') ?? '';
  const match = authorization.match(/^Bearer\s+(\S+)$/i);

  if (!match) return unauthorized(response);

  const accessToken = match[1];

  try {
    const { data, error } = await createSupabaseClient().auth.getUser(accessToken);

    if (error) {
      if (Number(error.status) >= 500) {
        return response.status(503).json({
          error: { message: 'Authentication service is temporarily unavailable.' },
        });
      }
      return unauthorized(response);
    }

    if (!data.user) return unauthorized(response);

    request.auth = {
      user: data.user,
      accessToken,
    };
    // Future database operations use the verified user's token and remain subject to RLS.
    request.supabase = createUserSupabaseClient(accessToken);
    return next();
  } catch {
    return response.status(503).json({
      error: { message: 'Authentication service is temporarily unavailable.' },
    });
  }
}
