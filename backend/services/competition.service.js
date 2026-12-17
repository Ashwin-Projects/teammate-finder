const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const ALLOWED_STATUS_TRANSITIONS = {
  DRAFT: ['PENDING', 'APPROVED', 'ARCHIVED'],
  PENDING: ['APPROVED', 'DRAFT', 'ARCHIVED'],
  APPROVED: ['ACTIVE', 'DRAFT', 'ARCHIVED'],
  ACTIVE: ['COMPLETED', 'ARCHIVED'],
  COMPLETED: ['ARCHIVED'],
  ARCHIVED: ['DRAFT']
};

/**
 * Validate status transition according to lifecycle rules
 */
function isValidStatusTransition(currentStatus, newStatus) {
  if (!currentStatus || !newStatus) return false;
  if (currentStatus === newStatus) return true;
  const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus];
  return Boolean(allowed && allowed.includes(newStatus));
}

// Statuses in which normal users can see and join a competition
const JOINABLE_STATUSES = ['APPROVED', 'ACTIVE'];

function ruleError(statusCode, error) {
  return { ok: false, statusCode, error };
}

/**
 * Check whether a competition accepts new participants.
 */
function canJoinCompetition(competition) {
  if (!competition) return ruleError(404, 'Competition not found');
  if (!JOINABLE_STATUSES.includes(competition.status)) {
    return ruleError(400, `Cannot join a competition with status ${competition.status}`);
  }
  return { ok: true };
}

/**
 * Visibility rule shared by list and detail: admins see any status, normal users only joinable ones.
 */
function isStatusVisible(status, isAdmin) {
  return Boolean(isAdmin) || JOINABLE_STATUSES.includes(status);
}

/**
 * Prisma `status` filter for listing, derived from isStatusVisible.
 */
function resolveListStatusFilter(requestedStatus, isAdmin) {
  if (isAdmin) return requestedStatus || undefined;
  if (!requestedStatus) return { in: JOINABLE_STATUSES };
  return isStatusVisible(requestedStatus, isAdmin) ? requestedStatus : { in: [] };
}

/**
 * Detail visibility: a competition the caller may not see is reported as not found (404),
 * so hidden competitions are indistinguishable from missing ones.
 */
function checkCompetitionVisible(competition, isAdmin) {
  if (!competition || !isStatusVisible(competition.status, isAdmin)) {
    return ruleError(404, 'Competition not found');
  }
  return { ok: true };
}

/**
 * Fields of the competition's creator shown on the detail endpoint; the
 * creator's email is only shown to admins.
 */
function competitionCreatorSelect(isAdmin) {
  return isAdmin ? { id: true, name: true, email: true } : { id: true, name: true };
}

/**
 * Enforce competition rules for a team: the competition must be APPROVED or ACTIVE,
 * every member must have joined it, and the team cannot exceed competition.maxTeamSize.
 */
function checkTeamCompetitionRules({ competition, existingMemberIds, incomingUserIds, competitionMemberIds }) {
  if (!competition) return { ok: true };

  // Same statuses as joining: no new teams or members once a competition is closed or hidden
  if (!JOINABLE_STATUSES.includes(competition.status)) {
    return ruleError(400, `Competition is not open for teams (status ${competition.status})`);
  }

  const joined = new Set(competitionMemberIds);
  if (incomingUserIds.some((id) => !joined.has(id))) {
    return ruleError(400, 'All team members must have joined the competition');
  }

  const teamSize = new Set([...existingMemberIds, ...incomingUserIds]).size;
  if (teamSize > competition.maxTeamSize) {
    return ruleError(400, `Team exceeds the maximum team size of ${competition.maxTeamSize} for this competition`);
  }

  return { ok: true };
}

/**
 * Validate input fields for creating or updating a competition
 */
function validateCompetitionInput(data, isUpdate = false) {
  const errors = [];

  if (!isUpdate || data.name !== undefined) {
    if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
      errors.push('Competition name is required and must be a non-empty string');
    }
  }

  if (data.maxTeamSize !== undefined) {
    const size = Number(data.maxTeamSize);
    if (isNaN(size) || size < 1 || size > 50) {
      errors.push('maxTeamSize must be a number between 1 and 50');
    }
  }

  if (data.startDate && data.endDate) {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);

    if (isNaN(start.getTime())) {
      errors.push('startDate must be a valid date');
    }
    if (isNaN(end.getTime())) {
      errors.push('endDate must be a valid date');
    }
    if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end < start) {
      errors.push('endDate cannot be before startDate');
    }
  }

  return errors;
}

/**
 * Create a new competition entry (Admin or Organizer)
 */
async function createCompetition(data, creatorUserId) {
  const validationErrors = validateCompetitionInput(data);
  if (validationErrors.length > 0) {
    const err = new Error(validationErrors.join('; '));
    err.statusCode = 400;
    throw err;
  }

  const {
    name,
    description,
    organizer,
    startDate,
    endDate,
    maxTeamSize,
    requiredSkills,
    status
  } = data;

  const initialStatus = status && ALLOWED_STATUS_TRANSITIONS.DRAFT.includes(status) ? status : 'DRAFT';

  const competition = await prisma.competition.create({
    data: {
      name: name.trim(),
      description: description ? description.trim() : null,
      organizer: organizer ? organizer.trim() : null,
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
      maxTeamSize: maxTeamSize ? Number(maxTeamSize) : 4,
      requiredSkills: Array.isArray(requiredSkills) ? requiredSkills : [],
      status: initialStatus,
      createdByUserId: creatorUserId || null
    }
  });

  return competition;
}

/**
 * List competitions with optional status and search filter
 */
async function listCompetitions(filters = {}) {
  const { status, search, limit = 20, offset = 0, isAdmin = false, userId } = filters;
  const where = {};

  const statusFilter = resolveListStatusFilter(status, isAdmin);
  if (statusFilter !== undefined) {
    where.status = statusFilter;
  }

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { organizer: { contains: search, mode: 'insensitive' } }
    ];
  }

  const [competitions, total] = await Promise.all([
    prisma.competition.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: Number(limit),
      skip: Number(offset),
      include: {
        _count: {
          select: {
            teams: true,
            members: true
          }
        },
        // Only the caller's own membership row, to derive isJoined
        members: { where: { userId }, select: { id: true } }
      }
    }),
    prisma.competition.count({ where })
  ]);

  return {
    competitions: competitions.map(({ members, ...competition }) => ({
      ...competition,
      isJoined: members.length > 0
    })),
    total
  };
}

/**
 * Whether the user has the admin role.
 */
async function isUserAdmin(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  return user?.role === 'admin';
}

function throwRuleError(result) {
  const err = new Error(result.error);
  err.statusCode = result.statusCode;
  throw err;
}

/**
 * Join a competition. Idempotent: joining twice returns the existing membership.
 */
async function joinCompetition(competitionId, userId) {
  const competition = await prisma.competition.findUnique({ where: { id: competitionId } });
  const check = canJoinCompetition(competition);
  if (!check.ok) throwRuleError(check);

  return prisma.competitionMember.upsert({
    where: { competitionId_userId: { competitionId, userId } },
    update: {},
    create: { competitionId, userId }
  });
}

/**
 * Leave a competition. Idempotent. Refused while the user is on a team for this
 * competition, so team membership never outlives competition membership.
 */
async function leaveCompetition(competitionId, userId) {
  const teamMemberships = await prisma.teamMember.count({
    where: { userId, team: { competitionId } }
  });
  if (teamMemberships > 0) {
    throwRuleError({ statusCode: 409, error: 'Leave your team for this competition before leaving the competition' });
  }

  await prisma.competitionMember.deleteMany({ where: { competitionId, userId } });
}

/**
 * Load the competition (if any) and throw a statusCode error when the team change
 * breaks its rules. Only the incoming users' membership rows are fetched.
 * Returns the competition, or null when competitionId is empty.
 */
async function assertTeamCompetitionRules({ competitionId, existingMemberIds, incomingUserIds }) {
  if (!competitionId) return null;

  const [competition, joinedRows] = await Promise.all([
    prisma.competition.findUnique({ where: { id: competitionId } }),
    prisma.competitionMember.findMany({
      where: { competitionId, userId: { in: incomingUserIds } },
      select: { userId: true }
    })
  ]);
  if (!competition) throwRuleError({ statusCode: 404, error: 'Competition not found' });

  const check = checkTeamCompetitionRules({
    competition,
    existingMemberIds,
    incomingUserIds,
    competitionMemberIds: joinedRows.map((row) => row.userId)
  });
  if (!check.ok) throwRuleError(check);

  return competition;
}

/**
 * Get single competition details. Non-admins get 404 for competitions that are not
 * APPROVED/ACTIVE; pass isAdmin: true for admin callers.
 */
async function getCompetitionById(id, { isAdmin = false } = {}) {
  const competition = await prisma.competition.findUnique({
    where: { id },
    include: {
      createdByUser: { select: competitionCreatorSelect(isAdmin) },
      _count: {
        select: {
          teams: true,
          members: true
        }
      }
    }
  });

  const check = checkCompetitionVisible(competition, isAdmin);
  if (!check.ok) throwRuleError(check);

  return competition;
}

/**
 * Update competition details and/or status with lifecycle validation
 */
async function updateCompetition(id, data) {
  const existing = await getCompetitionById(id, { isAdmin: true });

  const validationErrors = validateCompetitionInput(data, true);
  if (validationErrors.length > 0) {
    const err = new Error(validationErrors.join('; '));
    err.statusCode = 400;
    throw err;
  }

  if (data.status && data.status !== existing.status) {
    if (!isValidStatusTransition(existing.status, data.status)) {
      const err = new Error(`Invalid status transition from ${existing.status} to ${data.status}`);
      err.statusCode = 400;
      throw err;
    }
  }

  const updateFields = {};
  if (data.name !== undefined) updateFields.name = data.name.trim();
  if (data.description !== undefined) updateFields.description = data.description ? data.description.trim() : null;
  if (data.organizer !== undefined) updateFields.organizer = data.organizer ? data.organizer.trim() : null;
  if (data.startDate !== undefined) updateFields.startDate = data.startDate ? new Date(data.startDate) : null;
  if (data.endDate !== undefined) updateFields.endDate = data.endDate ? new Date(data.endDate) : null;
  if (data.maxTeamSize !== undefined) updateFields.maxTeamSize = Number(data.maxTeamSize);
  if (data.requiredSkills !== undefined) updateFields.requiredSkills = Array.isArray(data.requiredSkills) ? data.requiredSkills : [];
  if (data.status !== undefined) updateFields.status = data.status;

  const updated = await prisma.competition.update({
    where: { id },
    data: updateFields
  });

  return updated;
}

/**
 * Update competition status helper
 */
async function updateCompetitionStatus(id, newStatus) {
  return updateCompetition(id, { status: newStatus });
}

module.exports = {
  ALLOWED_STATUS_TRANSITIONS,
  JOINABLE_STATUSES,
  canJoinCompetition,
  isStatusVisible,
  resolveListStatusFilter,
  checkCompetitionVisible,
  competitionCreatorSelect,
  checkTeamCompetitionRules,
  isValidStatusTransition,
  validateCompetitionInput,
  createCompetition,
  listCompetitions,
  isUserAdmin,
  joinCompetition,
  leaveCompetition,
  assertTeamCompetitionRules,
  getCompetitionById,
  updateCompetition,
  updateCompetitionStatus
};
