const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const {
  authenticateSocketToken,
  isTeamMember,
  validateMessageContent,
  buildMessageData,
  evictFromTeamRoom,
  MAX_MESSAGE_LENGTH
} = require('../utils/socketAuth');

function fakeIo(sockets) {
  const left = [];
  const evictedRooms = [];
  return {
    left,
    evictedRooms,
    in(room) {
      return {
        fetchSockets: async () =>
          sockets.map((s) => ({ ...s, leave: (r) => left.push([s.id, r]) })),
        socketsLeave: (r) => evictedRooms.push([room, r])
      };
    }
  };
}

const SECRET = 'test-secret';

test('authenticateSocketToken returns userId for a valid token', () => {
  const token = jwt.sign({ userId: 'user-1', email: 'a@b.c' }, SECRET);
  assert.equal(authenticateSocketToken(token, SECRET), 'user-1');
});

test('authenticateSocketToken rejects a missing token', () => {
  assert.throws(() => authenticateSocketToken(undefined, SECRET), /token/i);
  assert.throws(() => authenticateSocketToken('', SECRET), /token/i);
});

test('authenticateSocketToken rejects a token signed with another secret', () => {
  const token = jwt.sign({ userId: 'user-1' }, 'other-secret');
  assert.throws(() => authenticateSocketToken(token, SECRET));
});

test('authenticateSocketToken rejects a token without a userId claim', () => {
  const token = jwt.sign({ email: 'a@b.c' }, SECRET);
  assert.throws(() => authenticateSocketToken(token, SECRET), /token/i);
});

test('authenticateSocketToken rejects when the server secret is not configured', () => {
  const token = jwt.sign({ userId: 'user-1' }, SECRET);
  assert.throws(() => authenticateSocketToken(token, undefined));
});

test('isTeamMember rejects a non-member', async () => {
  const findMembership = async () => null;
  assert.equal(await isTeamMember(findMembership, 'team-1', 'user-1'), false);
});

test('isTeamMember accepts a member and queries with the given ids', async () => {
  const calls = [];
  const findMembership = async (teamId, userId) => {
    calls.push([teamId, userId]);
    return { id: 'm1', teamId, userId };
  };
  assert.equal(await isTeamMember(findMembership, 'team-1', 'user-1'), true);
  assert.deepEqual(calls, [['team-1', 'user-1']]);
});

test('isTeamMember rejects invalid teamId or userId without querying', async () => {
  let called = false;
  const findMembership = async () => { called = true; return { id: 'm1' }; };
  assert.equal(await isTeamMember(findMembership, undefined, 'user-1'), false);
  assert.equal(await isTeamMember(findMembership, { $ne: null }, 'user-1'), false);
  assert.equal(await isTeamMember(findMembership, 'team-1', null), false);
  assert.equal(called, false);
});

test('validateMessageContent rejects empty, whitespace and non-string content', () => {
  assert.equal(validateMessageContent('').ok, false);
  assert.equal(validateMessageContent('   ').ok, false);
  assert.equal(validateMessageContent(undefined).ok, false);
  assert.equal(validateMessageContent(42).ok, false);
});

test('validateMessageContent rejects content over the max length', () => {
  assert.equal(validateMessageContent('a'.repeat(MAX_MESSAGE_LENGTH)).ok, true);
  assert.equal(validateMessageContent('a'.repeat(MAX_MESSAGE_LENGTH + 1)).ok, false);
  assert.equal(MAX_MESSAGE_LENGTH, 2000);
});

test('validateMessageContent returns trimmed content', () => {
  assert.deepEqual(validateMessageContent('  hi  '), { ok: true, content: 'hi' });
});

test('buildMessageData ignores a spoofed senderId and senderName', () => {
  const data = buildMessageData(
    { teamId: 'team-1', content: 'hello', senderId: 'attacker', senderName: 'Admin' },
    'user-1'
  );
  assert.deepEqual(data, { teamId: 'team-1', senderId: 'user-1', content: 'hello' });
});

test('evictFromTeamRoom removes only the removed user\'s sockets from the room', async () => {
  const io = fakeIo([
    { id: 's1', data: { userId: 'removed' } },
    { id: 's2', data: { userId: 'stays' } },
    { id: 's3', data: { userId: 'removed' } }
  ]);
  await evictFromTeamRoom(io, 'team-1', 'removed');
  assert.deepEqual(io.left, [['s1', 'team-1'], ['s3', 'team-1']]);
});

test('evictFromTeamRoom empties the room when no user is given (team deleted)', async () => {
  const io = fakeIo([{ id: 's1', data: { userId: 'u1' } }]);
  await evictFromTeamRoom(io, 'team-1');
  assert.deepEqual(io.evictedRooms, [['team-1', 'team-1']]);
  assert.deepEqual(io.left, []);
});

test('evictFromTeamRoom is a no-op without an io instance', async () => {
  await evictFromTeamRoom(undefined, 'team-1', 'u1');
});
