export function errorHandler(error, _request, response, _next) {
  console.error(error);

  const statusCode = Number.isInteger(error.statusCode)
    && error.statusCode >= 400
    && error.statusCode < 600
    ? error.statusCode
    : 500;

  const payload = {
    message: statusCode === 500 ? 'Internal server error' : error.message,
  };

  if (statusCode === 400 && error.fields && typeof error.fields === 'object') {
    payload.fields = error.fields;
  }

  response.status(statusCode).json({ error: payload });
}
