const { DEMO_PASSWORD, DEMO_USERS, DEMO_COMPETITIONS } = require('./demoData');

/**
 * Seed the demo dataset: 1 admin, regular users with profiles, and
 * competitions (2 visible, 1 DRAFT). No teams: the demo creates one live.
 * Idempotent: every write is an upsert on a unique key, and re-running
 * restores the seeded values.
 */
async function seedDemo(prisma, hashPassword) {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  for (const { email, name, role, profile } of DEMO_USERS) {
    await prisma.user.upsert({
      where: { email },
      create: { email, name, role, passwordHash, profile: { create: profile } },
      update: { name, role, passwordHash, profile: { upsert: { create: profile, update: profile } } }
    });
  }

  for (const { id, startDate, endDate, ...rest } of DEMO_COMPETITIONS) {
    const data = { ...rest, startDate: new Date(startDate), endDate: new Date(endDate) };
    await prisma.competition.upsert({
      where: { id },
      create: { id, ...data },
      update: data
    });
  }
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', '::1'];

/**
 * The demo seed creates an admin with a public demo password, so it only runs
 * against a local database unless ALLOW_DEMO_SEED=1 is set explicitly.
 */
function isDemoSeedAllowed(env) {
  if (env.ALLOW_DEMO_SEED === '1') return true;
  try {
    return LOCAL_HOSTS.includes(new URL(env.DB_URL).hostname);
  } catch {
    return false;
  }
}

function printCredentials() {
  console.log('\nDemo accounts (DEMO-ONLY password, local use only):');
  for (const { email, role } of DEMO_USERS) {
    console.log(`  ${role === 'admin' ? 'admin' : 'user '}  ${email}  /  ${DEMO_PASSWORD}`);
  }
  console.log('\nCompetitions:');
  for (const { name, status, maxTeamSize } of DEMO_COMPETITIONS) {
    console.log(`  [${status}] ${name} (teams of up to ${maxTeamSize})`);
  }
}

async function main() {
  require('dotenv').config();
  if (!isDemoSeedAllowed(process.env)) {
    throw new Error(
      'Refusing to seed: DB_URL is not a local database. The demo seed creates an admin with a ' +
        'public demo password. Set ALLOW_DEMO_SEED=1 to seed this database anyway.'
    );
  }
  const { PrismaClient } = require('@prisma/client');
  const bcrypt = require('bcryptjs');
  const prisma = new PrismaClient();
  try {
    console.log('Seeding demo data...');
    await seedDemo(prisma, (pw) => bcrypt.hash(pw, 10));
    console.log('Demo data ready.');
    printCredentials();
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
}

module.exports = { seedDemo, isDemoSeedAllowed };
