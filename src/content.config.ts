import { defineCollection, z, reference } from 'astro:content';
import { glob, file } from 'astro/loaders';

// Data files are { "items": [...] } so the admin panel can edit them.
const items = (path: string) => file(path, { parser: (text) => JSON.parse(text).items });

const mediaItem = z.object({
  src: z.string(),
  alt: z.string().default(''),
  poster: z.string().optional(),
  ratio: z.string().optional(), // e.g. "16/9", "4/5"
  caption: z.string().optional(),
  focus: z.string().optional(), // object-position, e.g. "50% 30%"
});

// One JSON file per project in src/content/projects/
const projects = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    placeholder: z.boolean().default(false),
    status: z.enum(['published', 'draft']).default('published'),
    featured: z.boolean().default(false),
    order: z.number().default(100),
    cardWide: z.boolean().optional(), // force the Work card wide (true) or vertical (false)
    homeOrder: z.number().optional(), // place among the home page's featured cards (falls back to order)
    // photography | multicam | aftermovie | commercial — decides the page layout
    type: z.enum(['photography', 'multicam', 'aftermovie', 'commercial']),
    category: reference('categories'),
    client: z.string().default(''),
    artist: z.string().default(''),
    location: z.string().default(''),
    name: z.string().default(''),  // short name on cards, e.g. "Tiësto" (falls back to title)
    place: z.string().default(''),
    cardCover: mediaItem.optional(), // a separate crop for cards (e.g. subject centred), project page keeps cover
    cardZoom: z.number().optional(), // zoom the cover on cards only (e.g. 1.15), not on the project page // short place on cards, e.g. "Pyramids — Egypt" (falls back to location)
    year: z.string().default(''),
    date: z.string().default(''),
    summary: z.string().default(''),
    overview: z.string().default(''),
    cover: mediaItem,
    hero: mediaItem.optional(),
    production: z.object({
      type: z.string().default(''),
      scope: z.array(z.string()).default([]),
      equipment: z.array(z.string()).default([]),
      details: z.array(z.string()).default([]),
      crew: z.array(z.object({ role: z.string(), name: z.string() })).default([]),
    }).default({}),
    gallery: z.array(mediaItem).default([]),
    stills: z.array(mediaItem).default([]), // frames from the film, shown as a row under it
    filmsTitle: z.string().optional(), // heading of the films section, e.g. "Drone show"
    films: z.array(mediaItem.extend({ title: z.string().default(''), heading: z.string().optional(), note: z.string().optional() })).default([]),
    // extra photo carousels (e.g. "Event photos" / "Setup photos"); placed with sections "gallery:<id>"
    galleries: z.array(z.object({ id: z.string(), title: z.string(), items: z.array(mediaItem).default([]) })).default([]),
    // grids of videos with play controls (e.g. interviews); sections "reel:<id>"
    reels: z.array(z.object({ id: z.string(), title: z.string(), note: z.string().optional(), items: z.array(mediaItem.extend({ label: z.string().default('') })).default([]) })).default([]),
    facts: z.array(z.object({ value: z.string(), label: z.string() })).default([]), // number strip under the meta row
    toc: z.boolean().default(false), // quick links to the page's sections
    alsoIn: z.array(reference('categories')).default([]), // extra categories the project shows under on Work
    angles: z.array(mediaItem.extend({ label: z.string() })).default([]),
    anglesNoun: z.string().default('angles'), // e.g. "parts" for a set cut into chapters
    bts: z.array(mediaItem).default([]),
    // a full video published elsewhere (artist's YouTube), embedded on click
    fullSet: z.object({
      youtube: z.string(), // video id
      title: z.string().default('Full set'),
      label: z.string().default('Official release'),
      start: z.number().default(0),
      poster: z.string().optional(),
    }).optional(),
    cameraPlan: z.object({
      placeholder: z.boolean().default(false),
      title: z.string().default('Main stage'),
      intro: z.string().default(''),
      // venue shapes on a 1000 x 640 plan
      areas: z.array(z.object({ label: z.string(), x: z.number(), y: z.number(), w: z.number(), h: z.number(), style: z.string().default('box') })).default([]),
      marks: z.array(z.object({ label: z.string(), x: z.number(), y: z.number() })).default([]),
      switchAt: z.object({ x: z.number(), y: z.number() }).optional(),
      roaming: z.string().optional(), // SVG path for the roaming route
      lines: z.array(z.object({ label: z.string().default(''), d: z.string() })).default([]), // barriers etc.
      cameras: z.array(z.object({
        id: z.string(), position: z.string(), camera: z.string().default(''), lens: z.string().default(''), shot: z.string().default(''),
        mode: z.enum(['fixed', 'operator', 'roaming', 'drone', 'fpv']),
        color: z.string().optional(), // pin / cone colour; falls back to the plan palette
        pins: z.array(z.object({ x: z.number(), y: z.number(), dir: z.number().default(-90), fov: z.number().default(50), range: z.number().default(200) })),
        route: z.string().optional(), // SVG path this camera moved along, drawn in its colour
      })).default([]),
    }).optional(),
    ogFocus: z.string().optional(), // crop point for the share image, e.g. "50% 60%"
    ogImage: z.string().optional(), // share image source when the cover is a video or crops badly (scripts/make-og.py)
    sections: z.array(z.string()).optional(), // override the page order of this project's type
    clientInfo: z.string().default(''),
    links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
  }),
});

const categories = defineCollection({
  loader: items('src/data/categories.json'),
  schema: z.object({ label: z.string(), order: z.number().default(100) }),
});

const capabilities = defineCollection({
  loader: items('src/data/capabilities.json'),
  schema: z.object({
    order: z.number(),
    title: z.string(),
    short: z.string(),
    intro: z.string(),
    media: mediaItem,
    whatWeDo: z.array(z.string()),
    whatWeDeliver: z.array(z.string()),
    approach: z.string(),
  }),
});

const person = z.object({
  name: z.string(),
  placeholder: z.boolean().default(false),
  role: z.string().default(''),
  image: z.string().default(''),
  logo: z.string().default(''),
  url: z.string().default(''),
  order: z.number().default(100),
});
const artists = defineCollection({ loader: items('src/data/artists.json'), schema: person });
const clients = defineCollection({ loader: items('src/data/clients.json'), schema: person });
const partners = defineCollection({ loader: items('src/data/partners.json'), schema: person });
const team = defineCollection({ loader: items('src/data/team.json'), schema: person.extend({ group: z.string() }) });

export const collections = { projects, categories, capabilities, artists, clients, partners, team };
