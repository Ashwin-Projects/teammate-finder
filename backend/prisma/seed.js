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

module.exports = { seedDemo };
