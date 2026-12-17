import type { Person } from '../types';

export const PEOPLE: Person[] = [
  { id: 'pragya', name: 'Pragya Bharti', initials: 'PB', role: 'Engineering Manager, Checkout', team: 'Engineering', isManager: true },
  { id: 'rohan', name: 'Rohan Mehta', initials: 'RM', role: 'Backend engineer', team: 'Engineering', isReport: true },
  { id: 'sana', name: 'Sana Khan', initials: 'SK', role: 'Backend engineer', team: 'Engineering', isReport: true },
  { id: 'vikram', name: 'Vikram Nair', initials: 'VN', role: 'Senior engineer', team: 'Engineering', isReport: true },
  { id: 'arjun', name: 'Arjun Gupta', initials: 'AG', role: 'Frontend engineer', team: 'Engineering', isReport: true },
  { id: 'divya', name: 'Divya Menon', initials: 'DM', role: 'QA engineer', team: 'Engineering', isReport: true },
  { id: 'priya', name: 'Priya Shah', initials: 'PS', role: 'Support Tier-2', team: 'Support', isReport: true },
  { id: 'neha', name: 'Neha Joshi', initials: 'NJ', role: 'Support lead', team: 'Support', isReport: true },
  { id: 'meera', name: 'Meera Iyer', initials: 'MI', role: 'Support Tier-1', team: 'Support', isReport: true },
  { id: 'farhan', name: 'Farhan Ali', initials: 'FA', role: 'Support Tier-1', team: 'Support', isReport: true },
  { id: 'kabir', name: 'Kabir Bose', initials: 'KB', role: 'Infra lead, other team', team: 'External' },
  { id: 'acme', name: 'Acme Corp', initials: 'AC', role: 'Customer', team: 'External' },
  { id: 'zenith', name: 'Zenith Ltd', initials: 'ZL', role: 'Customer', team: 'External' },
  { id: 'brightline', name: 'Brightline Foods', initials: 'BF', role: 'Customer', team: 'External' },
  { id: 'finance', name: 'Finance team', initials: 'FT', role: 'Finance', team: 'External' },
  { id: 'hr', name: 'People team', initials: 'PT', role: 'HR', team: 'External' },
  { id: 'vendor', name: 'PayGate Support', initials: 'PG', role: 'Payments vendor', team: 'External' },
];

export const PEOPLE_BY_ID: Record<string, Person> = Object.fromEntries(PEOPLE.map((p) => [p.id, p]));

export const person = (id: string): Person =>
  PEOPLE_BY_ID[id] ?? { id, name: id, initials: id.slice(0, 2).toUpperCase(), role: '', team: 'External' };

export const firstName = (id: string): string => person(id).name.split(' ')[0];

/** People the Assign menu offers: Pragya ("Me") first, the 9 reportees, then Kabir. */
export const ASSIGNEES: Person[] = [
  PEOPLE_BY_ID.pragya,
  ...PEOPLE.filter((p) => p.isReport),
  PEOPLE_BY_ID.kabir,
];
