import { bestStreak, visit } from '@/components/visit';
import { projectApp, type AppId, type Part } from './Home';

export type Note = { id: string; app: AppId; title: string; text: string; part?: Part };
export type Ocala = { now: string; feels: string; hi: string; sky: string; temp: number };

const MOST = 5;
const short = (text: string) => (text.length > 42 ? `${text.slice(0, 40).trimEnd()}…` : text);

// Every one is true: of what this visitor did here, of Ocala as it is now, or of
// how a project works (projectDetails in constants says each at length).
export function notes(ocala: Ocala | null): Note[] {
  const best = bestStreak(), all: (Note | false | null)[] = [
    !!visit.draft && {
      id: 'draft', app: 'contact', title: 'Your message is still here', text: `“${short(visit.draft)}”`,
    },
    visit.messy && {
      id: 'mess', app: 'desk', title: 'You left my desk a mess', text: 'The button for that says Tidy up.',
    },
    best > 1 ? {
      id: 'streak', app: 'desk', part: 'ball', title: `${best} in a row on my hoop`, text: 'Your best so far. After every three, the ball moves.',
    } : {
      id: 'hoop', app: 'desk', part: 'ball', title: 'There’s a basketball hoop on my desk', text: 'Flick the ball up to shoot.',
    },
    ocala && {
      id: 'weather', app: 'weather', title: `${ocala.now} in Ocala right now`,
      text: ocala.temp < 50 ? 'Yes, that is in Florida.' : ocala.temp > 91 ? `It feels like ${ocala.feels}.` : `${ocala.sky}, with a high of ${ocala.hi} today.`,
    },
    {
      id: 'store', app: projectApp('StoreOperations'), title: 'Two people paid for the last one', text: 'StoreOperations refunds the second and says why.',
    },
    {
      id: 'artify', app: projectApp('ArtifyMe'), title: 'Your phone can go to sleep', text: 'ArtifyMe keeps painting on the server.',
    },
    {
      id: 'sparks', app: projectApp('Sparks'), title: 'The signal dropped mid-send', text: 'Try again, and Sparks still saves only one message.',
    },
  ];
  return all.filter((n): n is Note => !!n && !visit.cleared.has(n.id)).slice(0, MOST);
}
