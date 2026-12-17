/**
 * Shared Prisma `select` shapes. Prisma rejects a query that uses both `select`
 * and `include` on the same level, so relations are selected here instead.
 * tests/querySelects.test.js checks each shape against the Prisma client.
 */

// GET /api/auth/me: the caller's identity and profile, never the password hash
const CURRENT_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  createdAt: true,
  profile: true
};

// GET /api/team/:teamId and POST /api/team: each member's public identity and profile
const TEAM_MEMBER_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  profile: true
};

module.exports = {
  CURRENT_USER_SELECT,
  TEAM_MEMBER_USER_SELECT
};
