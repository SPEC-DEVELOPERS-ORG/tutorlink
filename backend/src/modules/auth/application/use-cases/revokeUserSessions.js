export default function createRevokeUserSessions({
  sessionRepository,
  clock = () => new Date(),
}) {
  return async function revokeUserSessions(userId) {
    return sessionRepository.revokeAllForUser(userId, clock());
  };
}
