const test = require('node:test');
const assert = require('node:assert/strict');
const { DEMO_PASSWORD, DEMO_USERS, DEMO_COMPETITIONS } = require('../prisma/demoData');
const { seedDemo, isDemoSeedAllowed } = require('../prisma/seed');
const { isValidStatusTransition, JOINABLE_STATUSES } = require('../services/competition.service');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

test('demo data has 1 admin and 3-4 regular users with unique emails', () => {
  const admins = DEMO_USERS.filter((u) => u.role === 'admin');
  const regular = DEMO_USERS.filter((u) => u.role === 'user');
  assert.equal(admins.length, 1);
  assert.ok(regular.length >= 3 && regular.length <= 4, `regular users: ${regular.length}`);
  assert.equal(new Set(DEMO_USERS.map((u) => u.email)).size, DEMO_USERS.length);
  for (const user of DEMO_USERS) {
    assert.ok(user.profile.skills.length >= 3, `${user.email} needs skills for matching`);
  }
});

test('demo data has 2 visible competitions and 1 DRAFT the admin can approve', () => {
  const visible = DEMO_COMPETITIONS.filter((c) => JOINABLE_STATUSES.includes(c.status));
  const drafts = DEMO_COMPETITIONS.filter((c) => c.status === 'DRAFT');
  assert.equal(visible.length, 2);
  assert.equal(drafts.length, 1);
  assert.ok(isValidStatusTransition('DRAFT', 'APPROVED'));
  for (const competition of DEMO_COMPETITIONS) assert.match(competition.id, UUID);
  assert.equal(new Set(DEMO_COMPETITIONS.map((c) => c.id)).size, DEMO_COMPETITIONS.length);
});

test('demo password is an obvious demo value', () => {
  assert.equal(DEMO_PASSWORD, 'password123');
});

// Records every Prisma call; only the methods the seed may use exist.
function fakePrisma() {
  const calls = [];
  const model = (name) => ({
    upsert: async (args) => {
      calls.push({ model: name, op: 'upsert', args });
      return { id: args.where.id || `id-${args.where.email}`, ...args.create };
    }
  });
  return { calls, user: model('user'), competition: model('competition') };
}

test('seedDemo only upserts by unique key, so re-running gives the same result', async () => {
  const hash = async (pw) => `hashed:${pw}`;
  const first = fakePrisma();
  const second = fakePrisma();
  await seedDemo(first, hash);
  await seedDemo(second, hash);

  assert.equal(first.calls.length, DEMO_USERS.length + DEMO_COMPETITIONS.length);
  assert.ok(first.calls.every((c) => c.op === 'upsert'));
  assert.deepEqual(first.calls, second.calls, 'second run must issue identical writes');

  for (const call of first.calls.filter((c) => c.model === 'user')) {
    assert.deepEqual(Object.keys(call.args.where), ['email']);
    assert.equal(call.args.update.passwordHash, 'hashed:password123');
    assert.ok(call.args.update.profile.upsert, 'profile is upserted on re-run');
  }
  for (const call of first.calls.filter((c) => c.model === 'competition')) {
    assert.deepEqual(Object.keys(call.args.where), ['id']);
    assert.equal(call.args.update.status, call.args.create.status, 're-run restores seeded status');
  }
});

test('isDemoSeedAllowed only allows local databases unless explicitly overridden', () => {
  const url = (host) => `postgresql://u:p@${host}:5432/teammatefinder?schema=public`;
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    assert.equal(isDemoSeedAllowed({ DB_URL: url(host) }), true, host);
  }
  assert.equal(isDemoSeedAllowed({ DB_URL: url('db.example-cloud.com') }), false);
  assert.equal(isDemoSeedAllowed({ DB_URL: url('10.0.0.5') }), false);
  assert.equal(isDemoSeedAllowed({}), false, 'missing DB_URL is refused');
  assert.equal(isDemoSeedAllowed({ DB_URL: 'not a url' }), false);
  assert.equal(isDemoSeedAllowed({ DB_URL: url('db.example-cloud.com'), ALLOW_DEMO_SEED: '1' }), true);
});
