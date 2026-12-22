export default function createRevokeUserSessions({
  sessionRepository,
  clock = () => new Date(),
}) {
  return async function revokeUserSessions(userId, { session } = {}) {
    return sessionRepository.revokeAllForUser(userId, clock(), { session });
  };
}
