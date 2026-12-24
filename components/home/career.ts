import { education, experiences } from '@/constants';

// Jobs and the degree in one list, newest first, as the page and the desk show them
const school = education[0];
const spoken = (dates: string) => dates.replace(' - ', ' to ');

export const career = [
  ...experiences.map(e => ({ title: e.title, place: e.company, dates: spoken(e.date), text: e.summary, mark: e.logo[0], tint: e.tint })),
  { title: `B.S. ${school.field}`, place: school.institution, dates: spoken(school.years), text: `${school.bullets.join('. ')}.`, mark: school.logo[0], tint: school.tint },
];
