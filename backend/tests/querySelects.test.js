const test = require('node:test');
const assert = require('node:assert/strict');
const { PrismaClient, Prisma } = require('@prisma/client');
const { CURRENT_USER_SELECT, TEAM_MEMBER_USER_SELECT } = require('../utils/querySelects');

// Prisma validates query arguments before connecting, so an unreachable
// database still lets us tell invalid shapes (PrismaClientValidationError)
// from valid ones (which fail later, when connecting).
const prisma = new PrismaClient({ datasources: { db: { url: 'postgresql://x:x@127.0.0.1:1/x' } } });

async function validationError(query) {
  try {
    await query();
  } catch (error) {
    return error instanceof Prisma.PrismaClientValidationError ? error : null;
  }
  return null;
}

test.after(() => prisma.$disconnect());

test('detects a query that mixes select and include (sanity check)', async () => {
  const error = await validationError(() =>
    prisma.user.findUnique({ where: { id: 'x' }, select: { id: true }, include: { profile: true } })
  );
  assert.ok(error, 'expected a PrismaClientValidationError');
});

test('CURRENT_USER_SELECT (GET /api/auth/me) is a valid Prisma query shape', async () => {
  const error = await validationError(() =>
    prisma.user.findUnique({ where: { id: 'x' }, select: CURRENT_USER_SELECT })
  );
  assert.equal(error, null, error?.message);
  assert.equal(CURRENT_USER_SELECT.passwordHash, undefined, 'must never select passwordHash');
});

test('TEAM_MEMBER_USER_SELECT (GET/POST /api/team) is a valid Prisma query shape', async () => {
  const error = await validationError(() =>
    prisma.team.findUnique({
      where: { id: 'x' },
      include: { members: { include: { user: { select: TEAM_MEMBER_USER_SELECT } } } }
    })
  );
  assert.equal(error, null, error?.message);
  assert.equal(TEAM_MEMBER_USER_SELECT.profile, true, 'team views show member profiles');
  assert.equal(TEAM_MEMBER_USER_SELECT.passwordHash, undefined, 'must never select passwordHash');
});
