export function getCurrentUser(request, response) {
  response.status(200).json({
    user: {
      id: request.auth.user.id,
      email: request.auth.user.email ?? null,
    },
  });
}
