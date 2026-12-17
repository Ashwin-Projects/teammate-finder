/**
 * Demo dataset for `npm run seed`. DEMO-ONLY credentials: never reuse them
 * outside a local demo database.
 *
 * Competitions have fixed ids so the seed can upsert them (re-running restores
 * these exact values, including the DRAFT status after a demo approved it).
 * The DRAFT competition has maxTeamSize 2 so the demo can show the size rule
 * right after the admin approves it.
 */

const DEMO_PASSWORD = 'password123';

const DEMO_USERS = [
  {
    email: 'admin@example.com',
    name: 'Demo Admin',
    role: 'admin',
    profile: {
      bio: 'Competition organizer for the demo. Curates and approves competitions.',
      skills: ['Project Management', 'Python', 'Public Speaking'],
      interests: ['Hackathons', 'Community Building'],
      competitions: ['Hackathons'],
      experienceLevel: 'expert',
      availability: 'Weekdays'
    }
  },
  {
    email: 'alice@example.com',
    name: 'Alice Johnson',
    role: 'user',
    profile: {
      bio: 'ML engineer who loves turning messy data into working prototypes at hackathons.',
      skills: ['Python', 'Machine Learning', 'Data Science', 'React'],
      interests: ['AI', 'Data Analysis', 'Web Development'],
      competitions: ['Hackathons', 'AI Challenges'],
      experienceLevel: 'advanced',
      availability: 'Weekends'
    }
  },
  {
    email: 'bob@example.com',
    name: 'Bob Smith',
    role: 'user',
    profile: {
      bio: 'Full-stack developer who ships APIs and dashboards fast.',
      skills: ['JavaScript', 'Node.js', 'React', 'PostgreSQL', 'Python'],
      interests: ['Web Development', 'Cloud Computing', 'AI'],
      competitions: ['Hackathons', 'Coding Competitions'],
      experienceLevel: 'intermediate',
      availability: 'Evenings and Weekends'
    }
  },
  {
    email: 'carol@example.com',
    name: 'Carol Davis',
    role: 'user',
    profile: {
      bio: 'UI/UX designer who codes; makes demos look and feel finished.',
      skills: ['UI/UX Design', 'Figma', 'React', 'TypeScript'],
      interests: ['Design', 'Web Development', 'User Experience'],
      competitions: ['Hackathons', 'Design Challenges'],
      experienceLevel: 'intermediate',
      availability: 'Flexible'
    }
  },
  {
    email: 'david@example.com',
    name: 'David Lee',
    role: 'user',
    profile: {
      bio: 'Competitive programmer and security enthusiast.',
      skills: ['C++', 'Algorithms', 'Cybersecurity', 'Python'],
      interests: ['Security', 'Competitive Programming', 'AI'],
      competitions: ['CTF', 'Coding Competitions'],
      experienceLevel: 'expert',
      availability: 'Weekends'
    }
  }
];

const DEMO_COMPETITIONS = [
  {
    id: 'd3e0c0de-0000-4000-8000-000000000001',
    name: 'Smart Campus Hackathon 2027',
    description: 'Build software that makes campus life easier: navigation, events, accessibility.',
    organizer: 'University Tech Club',
    startDate: '2027-02-06T09:00:00.000Z',
    endDate: '2027-02-07T18:00:00.000Z',
    maxTeamSize: 4,
    requiredSkills: ['React', 'Node.js', 'UI/UX Design'],
    status: 'ACTIVE'
  },
  {
    id: 'd3e0c0de-0000-4000-8000-000000000002',
    name: 'AI for Good Challenge',
    description: 'Use machine learning to tackle a social or environmental problem.',
    organizer: 'Open Data Society',
    startDate: '2027-03-13T09:00:00.000Z',
    endDate: '2027-03-14T18:00:00.000Z',
    maxTeamSize: 3,
    requiredSkills: ['Python', 'Machine Learning', 'Data Science'],
    status: 'APPROVED'
  },
  {
    id: 'd3e0c0de-0000-4000-8000-000000000003',
    name: 'Green Tech Pair Ideathon',
    description: 'Pitch a climate-tech idea in pairs. Draft: hidden until an admin approves it.',
    organizer: 'Sustainability Lab',
    startDate: '2027-04-10T09:00:00.000Z',
    endDate: '2027-04-10T17:00:00.000Z',
    maxTeamSize: 2,
    requiredSkills: ['Python', 'UI/UX Design'],
    status: 'DRAFT'
  }
];

module.exports = { DEMO_PASSWORD, DEMO_USERS, DEMO_COMPETITIONS };
