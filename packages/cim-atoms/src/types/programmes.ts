// The programmes listed on cimindia.co.in, with spelling corrected and grouped by area.
// Durations, fees and eligibility are left out on purpose: the institute has not published them.

export const PROGRAMME_AREAS = [
  'Business & Management',
  'Finance & Trade',
  'Marketing & Media',
  'Technology',
  'Health & Social',
  'Law & Public Affairs',
  'Education & Languages',
  'Travel & Hospitality',
] as const;

export type ProgrammeArea = (typeof PROGRAMME_AREAS)[number];

const BY_AREA: Record<ProgrammeArea, string[]> = {
  'Business & Management': [
    'Business Management & Administration',
    'Personnel Management & Industrial Relations',
    'Human Resources Management',
    'Secretarial Practice & Office Management',
    'Company Secretary',
    'Co-operatives Management',
    'Project Management',
    'Production Planning & Control',
    'Total Quality Management (ISO 9000)',
    'Research Methodology',
  ],
  'Finance & Trade': [
    'Banking Management',
    'Finance Management & Administration',
    'Insurance Management',
    'Portfolio Management',
    'Macro & Micro Economics',
    'Export Marketing & Foreign Trade',
    'Clearing & Forwarding Management',
  ],
  'Marketing & Media': [
    'Marketing & Sales Management',
    'Public Relations & Advertising',
    'Journalism & Mass Communication',
  ],
  Technology: [
    'Computer Fundamentals & Applications',
    'Computer Programming & Management',
    'Information Technology',
    'Management Information Systems',
    'Networking & Internet Applications',
    'E-Commerce Applications',
  ],
  'Health & Social': [
    'Hospital Management',
    'Nursing Administration',
    'Public Health Management',
    'HIV & AIDS Control',
    'Food & Nutrition Management',
    'Counselling & Guidance',
    'Community Development',
    'Social & Rural Development',
    'Disaster Management',
    'Environment Management (ISO 14000)',
  ],
  'Law & Public Affairs': [
    'Public Administration',
    'Management of Public Enterprises (NGO)',
    'Human Rights & International Law',
    'International Relations & Diplomacy',
    'Criminology & Crime Management',
  ],
  'Education & Languages': [
    'Nursery Teacher Training',
    'Educational Administration',
    'Library Management',
    'English Language',
    'French Language',
  ],
  'Travel & Hospitality': [
    'Hotel Management',
    'Travel & Tourism Management',
    'Airline & Ticketing Management',
  ],
};

export interface Programme {
  id: string;
  name: string;
  area: ProgrammeArea;
}

export const programmeId = (name: string) =>
  name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const PROGRAMMES: Programme[] = PROGRAMME_AREAS.flatMap((area) =>
  BY_AREA[area].map((name) => ({ id: programmeId(name), name, area })),
);

export const findProgramme = (id: string) => PROGRAMMES.find((p) => p.id === id);
