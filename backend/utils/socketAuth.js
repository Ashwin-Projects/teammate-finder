const jwt = require('jsonwebtoken');

const MAX_MESSAGE_LENGTH = 2000;

/**
 * Verify a socket handshake JWT and return the authenticated userId.
 * Throws if the token is missing, invalid, or lacks a userId claim.
 */
function authenticateSocketToken(token, secret) {
  if (!token || typeof token !== 'string') {
    throw new Error('Authentication token missing');
  }
  if (!secret) {
    throw new Error('JWT secret not configured');
  }
  const decoded = jwt.verify(token, secret);
  if (!decoded || typeof decoded.userId !== 'string' || !decoded.userId) {
    throw new Error('Invalid token payload');
  }
  return decoded.userId;
}

/**
 * Check team membership via an injected lookup `findMembership(teamId, userId)`.
 * Rejects non-string ids without querying.
 */
async function isTeamMember(findMembership, teamId, userId) {
  if (typeof teamId !== 'string' || !teamId || typeof userId !== 'string' || !userId) {
    return false;
  }
  const membership = await findMembership(teamId, userId);
  return Boolean(membership);
}

/**
 * Join a team room only if the user is a member. Membership is checked again
 * after joining: if the user was removed (and evicted) while the first lookup
 * was in flight, the socket leaves again instead of staying in the room.
 * Returns whether the socket ended up in the room.
 */
async function joinTeamRoom(socket, findMembership, teamId, userId) {
  if (!(await isTeamMember(findMembership, teamId, userId))) return false;
  socket.join(teamId);
  if (!(await isTeamMember(findMembership, teamId, userId))) {
    socket.leave(teamId);
    return false;
  }
  return true;
}

/**
 * Validate chat message content: non-empty string, at most MAX_MESSAGE_LENGTH chars after trimming.
 */
function validateMessageContent(content) {
  if (typeof content !== 'string') {
    return { ok: false, error: 'Message content must be a string' };
  }
  const trimmed = content.trim();
  if (!trimmed) {
    return { ok: false, error: 'Message content cannot be empty' };
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    return { ok: false, error: `Message content cannot exceed ${MAX_MESSAGE_LENGTH} characters` };
  }
  return { ok: true, content: trimmed };
}

/**
 * Build the persisted message fields. The sender always comes from the
 * authenticated socket; any client-supplied senderId/senderName is ignored.
 */
function buildMessageData(payload, userId) {
  return {
    teamId: payload.teamId,
    senderId: userId,
    content: payload.content
  };
}

/**
 * Personal room every authenticated socket joins on connect, so a user's
 * sockets can be addressed together (adapter-friendly, no fetchSockets).
 */
function userRoom(userId) {
  return `user:${userId}`;
}

/**
 * Revoke live room access after membership changes. With a userId, only that
 * user's sockets leave the team room (member removed); without one, the whole
 * room is emptied (team deleted).
 */
async function evictFromTeamRoom(io, teamId, userId) {
  if (!io) return;
  io.in(userId ? userRoom(userId) : teamId).socketsLeave(teamId);
}

module.exports = {
  MAX_MESSAGE_LENGTH,
  evictFromTeamRoom,
  userRoom,
  authenticateSocketToken,
  isTeamMember,
  joinTeamRoom,
  validateMessageContent,
  buildMessageData
};
