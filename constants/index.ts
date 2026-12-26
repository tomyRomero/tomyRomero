// Personal info
const line = 'Full-stack engineer building home care software at MEDsys.';
// "Apr 2026" and "SQL Server" never split over two lines
export const together = (text: string) => text.replace(/ /g, '\u00a0');
export const techLine = (stack: string) => stack.split(', ').map(together).join(', ');

const whole = (text: string) => text.replace(/SQL Server/g, together);

const across = 'I work across C#/.NET services, React frontends, and the SQL Server work behind scheduling, billing, and authorizations';
const after = 'Nights and weekends I ship my own projects end to end. UVI graduate, bilingual in English and Spanish. SQL nerd.';

const bioParagraphs = [
  `${line} ${across}, and I like asking the right questions to get to the root of what's needed.`,
  after,
];

export const ME = {
  name:      'Tomy F. Romero',
  title:     'Full-Stack Software Engineer',
  location:  'Ocala, Florida',
  email:     'tomyfletcher99@hotmail.com',
  github:    'https://github.com/tomyRomero',
  linkedin:  'https://www.linkedin.com/in/tomyromero/',
  portfolio: 'https://tomyromero.vercel.app',
  bio: bioParagraphs.join(' '),
  line,
  across: whole(`${across}.`),
  after,
};

export const resumeFile = {
  href:     '/Tomy_Romero_Resume_Public.pdf',
  filename: 'Tomy_Romero_Resume.pdf',
};

// Skills
const skillGroups = {
  'Languages':    ['C#', 'JavaScript/TypeScript', 'SQL', 'HTML/CSS'],
  'Backend':      ['ASP.NET Core', 'REST APIs', 'API Design', 'Entity Framework', 'LINQ', 'SignalR', 'Authentication'],
  'Frontend':     ['React', 'React Native', 'Next.js', 'TanStack Query', 'Tailwind CSS', 'Accessibility'],
  'Data and cloud': ['SQL Server', 'T-SQL', 'Database Design', 'Azure', 'AWS'],
  'Tools':        ['Git', 'Docker', 'CI/CD', 'Unit Testing', 'Integration Testing', 'xUnit'],
} as const;
export type SkillName = (typeof skillGroups)[keyof typeof skillGroups][number];
export const skills: Record<string, readonly SkillName[]> = skillGroups;

export const coreStack: { name: string; skill: SkillName; area: string; cat: string }[] = [
  { name: 'C# / .NET',  skill: 'C#',         area: 'Backend',  cat: 'Backend' },
  { name: 'React',      skill: 'React',      area: 'Frontend', cat: 'Frontend' },
  { name: 'SQL Server', skill: 'SQL Server', area: 'Data',     cat: 'Data and cloud' },
];
export const coreSkills = coreStack.map(c => c.skill);

// Where each skill was used, by a job's short name or a project's title
const inEveryProject: SkillName[] = [
  'C#', 'JavaScript/TypeScript', 'SQL', 'ASP.NET Core', 'REST APIs', 'API Design', 'Entity Framework', 'LINQ', 'Authentication',
  'Accessibility', 'SQL Server', 'T-SQL', 'Database Design', 'Git', 'Docker', 'CI/CD', 'Unit Testing', 'Integration Testing', 'xUnit',
];
export const skillsUsed: Record<string, SkillName[]> = {
  MEDsys:          ['C#', 'JavaScript/TypeScript', 'SQL', 'SQL Server', 'T-SQL', 'Azure'],
  'Local Chef':    ['SQL', 'Authentication', 'React', 'AWS'],
  Revature:        ['C#', 'SQL', 'React', 'SQL Server', 'Git', 'Docker', 'CI/CD', 'Unit Testing'],
  StoreOperations: [...inEveryProject, 'HTML/CSS', 'React', 'Next.js', 'Tailwind CSS'],
  ArtifyMe:        [...inEveryProject, 'React Native', 'TanStack Query'],
  Sparks:          [...inEveryProject, 'HTML/CSS', 'React', 'Next.js', 'Tailwind CSS', 'TanStack Query', 'SignalR'],
};


// About photos
import tomy       from '../public/assets/tomyRomeroGrad.jpeg';
import uvi        from '../public/assets/uvi.jpeg';
import president  from '../public/assets/presidentUvi.jpeg';
import deanslist  from '../public/assets/deanslist.jpeg';
import scholarship from '../public/assets/scholarship.jpeg';
import uvilogo    from '../public/assets/uvi_icon.webp';
import sga        from '../public/assets/sga.jpeg';
import newyork    from '../public/assets/newyork.jpg';
import rhodeisland from '../public/assets/rhodeisland.jpg';
import fall       from '../public/assets/picnic.jpg';
import headshot   from '../public/assets/headshot.jpg';
import liberty    from '../public/assets/statue-of-liberty.jpg';
import stamford   from '../public/assets/stamford-ct.jpg';
import river      from '../public/assets/autumn-river.jpg';
import hallOfFame from '../public/assets/basketball-hall-of-fame.jpg';
import winter     from '../public/assets/winter-ct.jpg';

export const profilePhoto = headshot;

// x: where its subject is across, for a crop taller than it is
export const images = [
  { img: liberty,      title: 'Statue of Liberty', caption: 'Liberty',                    alt: 'Tomy Romero at the Statue of Liberty', x: '62%' },
  { img: stamford,     title: 'Stamford, CT',                                             alt: 'Tomy Romero in Stamford, Connecticut' },
  { img: river,        title: 'Autumn River', caption: 'Autumn',                          alt: 'A river in autumn' },
  { img: tomy,         title: 'Graduation',                                               alt: 'Tomy Romero at graduation' },
  { img: winter,       title: 'Winter in CT',                                             alt: 'A snowy park in Connecticut' },
  { img: newyork,      title: 'New York City',                                            alt: 'Picture of New York City' },
  { img: uvi,          title: 'University of the Virgin Islands', caption: 'Virgin Islands', alt: 'University of the Virgin Islands' },
  { img: hallOfFame,   title: 'Basketball Hall of Fame', caption: 'Hall of Fame',         alt: 'Tomy Romero at the Basketball Hall of Fame', x: '14%' },
  { img: president,    title: 'Picture with President of UVI',                            alt: 'Picture with President of University of the Virgin Islands' },
  { img: deanslist,    title: "Dean's List Reception",                                    alt: "Dean's List Reception" },
  { img: fall,         title: 'Fall Picnic',                                              alt: 'Fall Picnic', x: '25%' },
  { img: rhodeisland,  title: 'Rhode Island',                                             alt: 'Picture of Rhode Island' },
  { img: scholarship,  title: 'Scholarship Award',                                        alt: 'Scholarship Reception' },
  { img: uvilogo,      title: 'University of the Virgin Islands Logo',                    alt: 'University of the Virgin Islands logo' },
  { img: sga,          title: 'Student Government Association Junior Senator',             alt: 'Tomy Romero as SGA Junior Senator' },
];

// The home page's photo tile turns through these, in this order
export const homePhotos = [images[0], images[7], images[2], images[6], images[4]];

// The Mac's gallery. The first three are the prints in About Me.
export const aboutPhotos = [7, 2, 0, 11, 1, 5, 6, 10, 4, 9, 12, 14, 13].map(i => images[i]);

// The Photos app's personal album
export const ownPhotos = [0, 2, 7, 5, 4, 1, 11, 10, 6].map(i => images[i]);

// The Mac's photo widget turns through these: the ones not already pinned to
// its desktop, in an order that keeps clear of the home page's photo tile
export const widgetPhotos = [10, 1, 11, 2, 7, 0].map(i => images[i]);

// Project screenshots
// Generated by scripts/project-images.mjs from public/projects/<title>/.
// The first file is the card image.
import projectImages from './projectImages.json';

// framed: the image already includes its device (see-through corners)
// vivid: colorful enough to crop edge to edge (an album's cover uses the first of these)
export type Shot = { src: string; w: number; h: number; framed?: boolean; vivid?: boolean };
const projectSlug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const shotsFor = (title: string): Shot[] =>
  (projectImages as Record<string, Shot[]>)[projectSlug(title)] ?? [];
// Phone screenshots get a blurred backdrop instead of being cropped
export const isTallShot = (s?: Shot) => !!s && s.h > s.w * 1.15;
// "07-product-details.png" → "Product details"
export const shotLabel = (s: Shot) => {
  const name = s.src.split('/').pop()!.replace(/\.[a-z]+$/i, '').replace(/^\d+[-_ ]*/, '').replace(/[-_]+/g, ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
};

// Projects
export const projects = [
  {
    title:       'StoreOperations',
    platform:    'web' as 'web' | 'mobile',
    tagline:     'An online store, and the console that runs it',
    year:        '2026',
    techStack:   'Next.js, React, ASP.NET Core, SQL Server, Stripe',
    tint:        ['#d9dcff', '#f1d9ee'] as [string, string],
    description: 'A storefront with guest checkout, Stripe test payments and sales tax, plus a console for orders and branding.',
    link:        'https://github.com/tomyRomero/StoreOperations',
  },
  {
    title:       'ArtifyMe',
    platform:    'mobile' as 'web' | 'mobile',
    tagline:     'AI paintings from your own sketches',
    year:        '2026',
    techStack:   'React Native, Expo, ASP.NET Core, SQL Server, Python, Stable Diffusion',
    tint:        ['#ffe2c9', '#f3cfe6'] as [string, string],
    description: 'Draw a sketch and watch Stable Diffusion paint it step by step, with ControlNet following your lines.',
    link:        'https://github.com/tomyRomero/artifyme',
  },
  {
    title:       'Sparks',
    platform:    'web' as 'web' | 'mobile',
    tagline:     'A social network for creative ideas',
    year:        '2026',
    techStack:   'Next.js, React, ASP.NET Core, SQL Server, SignalR',
    tint:        ['#cfe0ff', '#d8f1f5'] as [string, string],
    description: 'A social network where each idea looks like what it is: a film pitch is a poster, a book plot is a book and a joke is a card you turn over. With AI drafts, comments and live chat.',
    link:        'https://github.com/tomyRomero/sparks',
  },
].map(p => ({ ...p, cover: shotsFor(p.title)[0] ?? null, image: shotsFor(p.title)[0]?.src ?? null }));

// The pictures the home page and the desk lead with, in order. A project that
// isn't listed, or whose files have all been replaced, uses its own order.
const LEADS: Record<string, string[]> = {
  StoreOperations: ['01-home', '13-console-home', '04-on-sale-dark', '18-phone-home'],
  ArtifyMe:        ['01-my-drawings', '02-drawing-and-painting', '05-coloring-it-in', '06-all-colored-in'],
  Sparks:          ['01-home', '02-AI-draft', '04-film-dark', '08-phone-film-dark'],
};
export const homeShots = (title: string): Shot[] => {
  const all = shotsFor(title);
  const lead = (LEADS[title] ?? []).flatMap(name => all.filter(x => x.src.includes(`/${name}.`)));
  return lead.length ? lead : all.slice(0, 5);
};

// Project details
// isLive shows the Live Demo buttons
export const projectDetails = [
  {
    title:       'Sparks',
    type:        'Full Stack Social Network with AI Drafting',
    description: `I built Sparks for ideas that aren’t finished yet. Write one sentence, pick a kind and Sparks drafts the rest for you to edit. Each kind looks like what it is: a film pitch hangs as a poster, a book plot stands as a book and a joke stays on its card until you turn it over. Then people talk about it in the comments, or send it to a friend in a chat.`,
    features: [
      'Ten kinds of spark, from film posters and books to haiku and jokes',
      'Drafts from Gemini and pictures from Cloudflare Workers AI',
      'Comments with replies and likes, and typing dots while someone writes',
      'Live chat with shared sparks, typing dots and read receipts',
      'Search, follows, grouped activity and who’s online',
      'Rotating refresh tokens, a list of signed-in devices, lockouts and rate limits',
      'Light and dark, designed for phone and computer',
      'API tests on a real SQL Server, and browser tests with accessibility checks in CI',
    ],
    decisions: [
      {
        title: 'Never send a message twice',
        body:  `The browser gives each message a key before it goes out, and a unique index in SQL Server turns away a second copy. If the reply gets lost, trying again is safe. I only tell the other person over SignalR once the message is saved.`,
      },
      {
        title: 'Keep sign-in on one origin',
        body:  `I route API requests, private images from Cloudflare R2 and SignalR connections through Next.js. That adds a hop, but the browser can use the same HttpOnly session cookie for a page request and a WebSocket connection.`,
      },
      {
        title: 'Let two requests share one token',
        body:  `A page and its data calls often send the same refresh token at the same moment. One conditional update picks a winner and the others still get in. A token that comes back after its replacement was used counts as stolen, and every session of that member ends.`,
      },
    ],
    livelink:   'https://github.com/tomyRomero/sparks',
    githubrepo: 'https://github.com/tomyRomero/sparks',
    year:       '2026',
    isLive:     false,
  },
  {
    title: 'ArtifyMe',
    type:  'Full Stack Mobile App with AI Image Generation',
    description: `I built ArtifyMe to turn a sketch on your phone into a painting that still follows the lines you drew. Describe the scene, pick a style and watch a crayon color it in with the model’s own unfinished painting. Then flip between your drawing and the painting to see where the model followed your lines and where it took liberties.`,
    features: [
      'Pen, pencil, marker, shapes, undo and redo',
      'Eight styles and a preview at each of 20 painting steps',
      'The drawing and its painting together, with a record of the outline, prompt and seed',
      'Face ID, an app lock, rotating refresh tokens and a list of signed-in devices',
      'Dark mode, VoiceOver support and reduced motion',
      'Automated tests for the mobile app, API and image service in CI',
    ],
    decisions: [
      {
        title: 'Let the phone go to sleep',
        body:  `I store each painting job in SQL Server. A worker in the .NET 10 API follows it even if you close the app. I limit each account to one active painting so repeated taps can’t queue up more GPU work.`,
      },
      {
        title: 'Keep the sketch in the picture',
        body:  `I matched the canvas to the model’s 512 × 768 output. That fixes the aspect ratio, but it also keeps every line in place when the Python FastAPI service sends the sketch to ControlNet. Stable Diffusion 1.5 paints the scene from the prompt.`,
      },
      {
        title: 'Give each image link an expiration time',
        body:  `I keep sketches and paintings private in Cloudflare R2. The app gets signed links that last an hour. It has to fetch fresh links for an older session, but a copied link won’t keep working indefinitely.`,
      },
    ],
    livelink:   'https://github.com/tomyRomero/artifyme',
    githubrepo: 'https://github.com/tomyRomero/artifyme',
    year:       '2026',
    isLive:     false,
  },
  {
    title: 'StoreOperations',
    type:  'Full Stack E-Commerce Platform',
    description: `I built StoreOperations for shoppers and store staff. A shopper can check out as a guest and track an order from an email link. In the console, staff can find that same order, add a tracking number or issue a refund.`,
    features: [
      'Product search, sale prices and a shopping bag',
      'Guest and account checkout with Stripe Tax and test payments',
      'Order history, shipping updates and private tracking links',
      'A console for orders, refunds, products, sale prices, customers and newsletters',
      'Live previews of the storefront theme, logo, colors and home page',
      'Cookie sessions, rate limits, lockouts and admin-only routes',
      'Works by keyboard in light and dark, with automated accessibility checks and WCAG 2.2 AA as the target',
      'Unit tests and SQL Server integration tests in CI, plus browser tests that pay with Stripe’s test card',
    ],
    decisions: [
      {
        title: 'When a checkout becomes an order',
        body:  `I calculate prices and shipping in the API, then ask Stripe for tax. I wait for the payment webhook before creating the order. Stock can change in that gap, so if an item sells out, the store refunds the payment and tells the shopper why.`,
      },
      {
        title: 'What if the mail server is down?',
        body:  `I save the order and its confirmation email in one SQL Server transaction. A worker sends the email from an outbox and retries failures. The receipt may arrive late, but the shopper can finish checkout while the mail server is down.`,
      },
      {
        title: 'One brand color on two backgrounds',
        body:  `An accent that reads well on white can disappear in dark mode. I keep the hue and adjust lightness in OKLCH until the text has enough contrast. The owner can preview both in the editor before publishing.`,
      },
    ],
    walkthrough: {
      label: 'Watch a demo order',
      video: '/storeoperations.mp4',
      transcript: '/storeoperations.txt',
      seconds: 15,
    },
    livelink:   'https://github.com/tomyRomero/StoreOperations',
    githubrepo: 'https://github.com/tomyRomero/StoreOperations',
    year:       '2026',
    isLive:     false,
  },
];

// Experience
// tint picks each organization's color (components/mac/Native.tsx); start
// and end are 'YYYY-MM' and drive the timeline, end null means current.
export type Tint = 'teal' | 'orange' | 'violet' | 'blue' | 'amber';

export const experiences: {
  title: string; company: string; short: string; logo: string; tint: Tint;
  start: string; end: string | null; date: string; location: string;
  summary: string; description: string[]; tech: string[];
}[] = [
  {
    title:   'Software Engineer I',
    company: 'MEDsys Software Solutions',
    short:   'MEDsys',
    logo:    'M',
    tint:    'teal' as Tint,
    start:   '2025-04',
    end:     null,
    date:    'April 2025 - Present',
    location: 'Remote',
    summary: whole('Full-stack features for a HIPAA-compliant platform that multiple home care agencies use, from requirements gathering through code review. Data exports to payroll systems, and slow SQL Server reports found and fixed.'),
    description: [
      'Develop and maintain full-stack features for a HIPAA-compliant platform serving multiple home care agencies, using C#, ASP.NET, JavaScript, and SQL Server.',
      'Build and enhance reporting tools, data entry forms, and billing and invoicing workflows for operational teams.',
      'Resolve production support tickets and bugs, working with QA to find root causes and propose solutions.',
      'Work with business stakeholders to turn operational needs into features, in an Agile environment using Jira and Confluence.',
    ],
    tech: ['C# .NET', 'ASP.NET Web Forms', 'SQL Server', 'JavaScript', 'Jira'],
  },
  {
    title:    'Software Developer Intern',
    company:  'Local Chef',
    short:    'Local Chef',
    logo:     'LC',
    tint:     'orange' as Tint,
    start:    '2025-01',
    end:      '2025-04',
    date:     'January 2025 - April 2025',
    location: 'Remote',
    summary: 'Features for a startup product on a small, fast-paced team. User authentication and payment integration.',
    description: [
      'Developed features for a startup product as part of a small, fast-paced engineering team.',
      'Helped build user authentication and payment integration for the platform.',
    ],
    tech: ['React', 'Spring Boot', 'AWS', 'MySQL', 'Stripe'],
  },
  {
    title:    'Software Developer Trainee',
    company:  'Revature',
    short:    'Revature',
    logo:     'R',
    tint:     'violet' as Tint,
    start:    '2024-06',
    end:      '2024-09',
    date:     'June 2024 - September 2024',
    location: 'Remote',
    summary: 'A structured Agile program across the full development lifecycle. Testing, continuous integration and version control.',
    description: [
      'Completed a structured Agile software development training program covering the full development lifecycle.',
      'Applied code quality practices including testing, continuous integration, and version control.',
    ],
    tech: ['C# .NET', 'React', 'MS SQL Server', 'Docker', 'CI/CD'],
  },
];

// The current job, in four words. The figure is the resume's.
export const job = {
  about: whole('A HIPAA-compliant platform that multiple home care agencies use, in C#, ASP.NET, JavaScript and SQL Server.'),
  words: [
    ['Build', 'Reporting tools, data entry forms, billing and invoicing, and exports to payroll systems.'],
    ['Query', whole('Slow SQL Server reports, fixed with query plans, indexes and rewritten queries.')],
    ['Fix',   'Production bugs, with QA, down to the root cause.'],
    ['Ask',   'The right questions, then build what people need.'],
  ] as [string, string][],
  count: '100+',
  countLabel: 'features, reports and fixes delivered to production, end to end',
};

// Education
export const education = [
  {
    institution: 'University of the Virgin Islands',
    degree:      'Bachelor of Science',
    field:       'Computer Science',
    period:      'August 2018 - December 2022',
    location:    'St. Thomas, USVI',
    logo:        'UVI',
    tint:        'blue' as Tint,
    years:       '2018 - 2022',
    bullets: [
      'Student Government Association Junior Senator',
      "Dean's List recipient for multiple semesters",
    ],
  },
];

// Certifications
export const certifications = [
  {
    name:         'AWS Cloud Quest: Cloud Practitioner',
    issuer:       'Amazon Web Services (AWS)',
    logo:         'AWS',
    tint:         'amber' as Tint,
    issued:       'Apr 2026',
    credentialId: null,
    url:          'https://www.credly.com/badges/a3e1cf34-d475-4f11-a3a9-fd19e0038af7/public_url',
  },
  {
    name:         'Microsoft SQL Server Specialization',
    issuer:       'Microsoft',
    logo:         'MS',
    tint:         'blue' as Tint,
    issued:       'Feb 2026',
    credentialId: '7SIMAY3OEGQN',
    url:          'https://www.coursera.org/account/accomplishments/specialization/7SIMAY3OEGQN',
  },
  {
    name:         'AWS Academy Cloud Foundations',
    issuer:       'Amazon Web Services (AWS)',
    logo:         'AWS',
    tint:         'amber' as Tint,
    issued:       'Sep 2022',
    credentialId: null,
    url:          'https://www.credly.com/badges/49f35d3b-7ea8-40ee-afde-77c8e7725827',
  },
];

// Contact
export const contactDetails = [
  { type: 'Email',    value: 'tomyfletcher99@hotmail.com',       href: 'mailto:tomyfletcher99@hotmail.com' },
  { type: 'LinkedIn', value: 'Tomy F. Romero',                   href: 'https://www.linkedin.com/in/tomyromero/' },
  { type: 'GitHub',   value: 'github.com/tomyRomero',            href: 'https://github.com/tomyRomero' },
  { type: 'Location', value: 'Ocala, Florida',                   href: '' },
];

export const contactHello =
  whole('About .NET, React or SQL Server, in English or Spanish. Email is the fastest way to reach me.');
