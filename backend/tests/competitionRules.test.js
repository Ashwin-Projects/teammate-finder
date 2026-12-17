const test = require('node:test');
const assert = require('node:assert/strict');
const {
  JOINABLE_STATUSES,
  canJoinCompetition,
  resolveListStatusFilter,
  checkCompetitionVisible,
  competitionCreatorSelect,
  checkTeamCompetitionRules
} = require('../services/competition.service');

test('canJoinCompetition allows only APPROVED or ACTIVE competitions', () => {
  assert.deepEqual(JOINABLE_STATUSES, ['APPROVED', 'ACTIVE']);
  assert.equal(canJoinCompetition({ status: 'APPROVED' }).ok, true);
  assert.equal(canJoinCompetition({ status: 'ACTIVE' }).ok, true);
  for (const status of ['DRAFT', 'PENDING', 'COMPLETED', 'ARCHIVED']) {
    const result = canJoinCompetition({ status });
    assert.equal(result.ok, false, status);
    assert.equal(result.statusCode, 400);
  }
});

test('canJoinCompetition returns 404 for a missing competition', () => {
  assert.deepEqual(canJoinCompetition(null).statusCode, 404);
});

test('resolveListStatusFilter restricts normal users to joinable statuses', () => {
  assert.deepEqual(resolveListStatusFilter(undefined, false), { in: JOINABLE_STATUSES });
  assert.equal(resolveListStatusFilter('ACTIVE', false), 'ACTIVE');
  // A normal user asking for a hidden status gets nothing, not everything
  assert.deepEqual(resolveListStatusFilter('DRAFT', false), { in: [] });
});

test('resolveListStatusFilter lets admins see any status', () => {
  assert.equal(resolveListStatusFilter(undefined, true), undefined);
  assert.equal(resolveListStatusFilter('DRAFT', true), 'DRAFT');
});

test('checkTeamCompetitionRules passes when the team has no competition', () => {
  const result = checkTeamCompetitionRules({
    competition: null,
    existingMemberIds: [],
    incomingUserIds: ['u1', 'u2'],
    competitionMemberIds: []
  });
  assert.equal(result.ok, true);
});

test('checkTeamCompetitionRules rejects users who have not joined the competition', () => {
  const result = checkTeamCompetitionRules({
    competition: { status: 'APPROVED', maxTeamSize: 4 },
    existingMemberIds: ['u1'],
    incomingUserIds: ['u2'],
    competitionMemberIds: ['u1']
  });
  assert.equal(result.ok, false);
  assert.equal(result.statusCode, 400);
  assert.match(result.error, /joined the competition/i);
});

test('checkTeamCompetitionRules allows a team exactly at maxTeamSize', () => {
  const result = checkTeamCompetitionRules({
    competition: { status: 'APPROVED', maxTeamSize: 3 },
    existingMemberIds: ['u1', 'u2'],
    incomingUserIds: ['u3'],
    competitionMemberIds: ['u1', 'u2', 'u3']
  });
  assert.equal(result.ok, true);
});

test('checkTeamCompetitionRules rejects a team that would exceed maxTeamSize', () => {
  const result = checkTeamCompetitionRules({
    competition: { status: 'APPROVED', maxTeamSize: 2 },
    existingMemberIds: ['u1', 'u2'],
    incomingUserIds: ['u3'],
    competitionMemberIds: ['u1', 'u2', 'u3']
  });
  assert.equal(result.ok, false);
  assert.equal(result.statusCode, 400);
  assert.match(result.error, /maximum team size/i);
});

test('checkTeamCompetitionRules counts duplicate ids once', () => {
  const result = checkTeamCompetitionRules({
    competition: { status: 'APPROVED', maxTeamSize: 2 },
    existingMemberIds: [],
    incomingUserIds: ['u1', 'u2', 'u2', 'u1'],
    competitionMemberIds: ['u1', 'u2']
  });
  assert.equal(result.ok, true);
});

test('checkCompetitionVisible hides a DRAFT competition from non-admins (404)', () => {
  const result = checkCompetitionVisible({ status: 'DRAFT' }, false);
  assert.equal(result.ok, false);
  assert.equal(result.statusCode, 404);
});

test('checkCompetitionVisible shows an APPROVED competition to non-admins (200)', () => {
  assert.equal(checkCompetitionVisible({ status: 'APPROVED' }, false).ok, true);
});

test('checkCompetitionVisible shows a DRAFT competition to admins (200)', () => {
  assert.equal(checkCompetitionVisible({ status: 'DRAFT' }, true).ok, true);
});

test('checkCompetitionVisible matches the list filter for every status', () => {
  for (const status of ['DRAFT', 'PENDING', 'APPROVED', 'ACTIVE', 'COMPLETED', 'ARCHIVED']) {
    const listed = resolveListStatusFilter(status, false) === status;
    assert.equal(checkCompetitionVisible({ status }, false).ok, listed, status);
  }
});

test('checkCompetitionVisible returns 404 for a missing competition', () => {
  assert.equal(checkCompetitionVisible(null, true).statusCode, 404);
});

test('checkTeamCompetitionRules refuses teams for competitions that are not APPROVED or ACTIVE', () => {
  for (const status of ['DRAFT', 'PENDING', 'COMPLETED', 'ARCHIVED']) {
    const result = checkTeamCompetitionRules({
      competition: { status, maxTeamSize: 4 },
      existingMemberIds: [],
      incomingUserIds: ['u1'],
      competitionMemberIds: ['u1']
    });
    assert.equal(result.ok, false, status);
    assert.equal(result.statusCode, 400);
    assert.match(result.error, /not open for teams/i);
  }
  for (const status of ['APPROVED', 'ACTIVE']) {
    const result = checkTeamCompetitionRules({
      competition: { status, maxTeamSize: 4 },
      existingMemberIds: [],
      incomingUserIds: ['u1'],
      competitionMemberIds: ['u1']
    });
    assert.equal(result.ok, true, status);
  }
});

test('competitionCreatorSelect hides the creator email from non-admins', () => {
  assert.deepEqual(competitionCreatorSelect(false), { id: true, name: true });
  assert.deepEqual(competitionCreatorSelect(true), { id: true, name: true, email: true });
});
