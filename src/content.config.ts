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
    // photography | multicam | aftermovie | commercial — decides the page layout
    type: z.enum(['photography', 'multicam', 'aftermovie', 'commercial']),
    category: reference('categories'),
    client: z.string().default(''),
    artist: z.string().default(''),
    location: z.string().default(''),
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
    films: z.array(mediaItem.extend({ title: z.string().default('') })).default([]),
    angles: z.array(mediaItem.extend({ label: z.string() })).default([]),
    bts: z.array(mediaItem).default([]),
    cameraPlan: z.object({
      title: z.string().default('Camera plan'),
      zones: z.array(z.object({ label: z.string(), x: z.number(), y: z.number(), w: z.number(), h: z.number(), dashed: z.boolean().optional(), solid: z.boolean().optional() })).default([]),
      cameras: z.array(z.object({ id: z.string(), x: z.number(), y: z.number(), angle: z.number().default(0), fov: z.number().default(50), range: z.number().default(120),
        type: z.enum(['fixed', 'operator', 'roaming', 'drone', 'fpv']), position: z.string().default(''), camera: z.string().default(''), lens: z.string().default(''), shot: z.string().default(''), hideRow: z.boolean().optional() })).default([]),
    }).optional(),
    schedule: z.object({
      days: z.array(z.object({ n: z.string(), label: z.string().default('') })),
      tracks: z.array(z.object({ name: z.string(), cells: z.array(z.number()) })),
    }).optional(),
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
