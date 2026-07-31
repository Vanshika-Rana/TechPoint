import { query } from './db.server'
import { rotateDailyTerm } from './rotate.server'

interface SeedTerm {
  term: string
  category: 'Company' | 'Framework' | 'Acronym' | 'Slang'
  hints: [string, string, string, string, string]
}

const SEED_TERMS: SeedTerm[] = [
  {
    term: 'Kubernetes',
    category: 'Framework',
    hints: [
      'This one escaped from a shipping metaphor and never looked back.',
      "Its nickname is a number sandwiched between two letters.",
      'Born inside a search-engine giant, based on an internal system called Borg.',
      "You'd reach for this when a single container isn't enough to orchestrate.",
      'Its CLI command starts with `kubectl`.',
    ],
  },
  {
    term: 'Stripe',
    category: 'Company',
    hints: [
      'Two brothers started this after a Y Combinator batch.',
      'Its API documentation is famous enough that other companies study it as a writing example.',
      "It powers the 'pay' button on a huge share of the internet's checkouts.",
      'Its test mode accepts a card number that is just one digit repeated sixteen times.',
      "Its API is organized around 'charges', 'customers', and 'webhooks'.",
    ],
  },
  {
    term: 'React',
    category: 'Framework',
    hints: [
      "Its component model made 'everything is a component' a common way to think about UIs.",
      'Born inside a social network to fix a newsfeed rendering problem.',
      'It popularized diffing a virtual copy of the page structure to speed up updates.',
      'Writing markup directly inside JavaScript (JSX) is basically synonymous with it.',
      '`useState` and `useEffect` are among its best-known exports.',
    ],
  },
  {
    term: 'YAML',
    category: 'Acronym',
    hints: [
      'This recursive acronym insists it is not something else.',
      'Indentation-sensitive, and allergic to tab characters.',
      'Config files ending in .yml exist because of it.',
      'Kubernetes manifests and CI workflow files are both commonly written in it.',
      "It stands for 'YAML Ain't Markup Language.'",
    ],
  },
  {
    term: 'Figma',
    category: 'Company',
    hints: [
      'Two founders bet that design tools belonged in a browser tab, not a native app.',
      'A much larger software company tried to buy it for $20 billion before regulators intervened.',
      'Its live multiplayer cursors made pair-designing feel like a shared document.',
      "'Auto Layout' is one of its most-loved features.",
      "It's the design tool with a two-tone 'F' logo made of geometric shapes.",
    ],
  },
  {
    term: 'Bikeshedding',
    category: 'Slang',
    hints: [
      'Named after a parable about a committee approving a nuclear power plant.',
      'It happens when the trivial gets more debate time than the important.',
      'The structure in question could be painted any color. That is exactly the point.',
      "You've done this if a code review argued about variable names for an hour but skipped the actual logic.",
      "Also known as Parkinson's Law of Triviality.",
    ],
  },
  {
    term: 'Docker',
    category: 'Company',
    hints: [
      'Its logo is a blue whale carrying cargo containers on its back.',
      'It did not invent Linux container technology, but made it usable for everyone.',
      "Its config recipe file's name ends in '-file', capitalized.",
      "'It works on my machine' was the problem this was built to kill.",
      'You build an image from a recipe, then run a container from that image: its two most famous CLI verbs.',
    ],
  },
  {
    term: 'CORS',
    category: 'Acronym',
    hints: [
      "Browsers enforce this so your bank's open tab can't quietly read your email's open tab.",
      "It's a same-origin policy relaxer, not a strict blocker, despite the errors it throws.",
      "The dreaded red console error about a missing 'Access-Control-Allow-Origin' header comes from this.",
      'Preflight OPTIONS requests exist because of it.',
      'It stands for Cross-Origin Resource Sharing.',
    ],
  },
  {
    term: 'Vercel',
    category: 'Company',
    hints: [
      'Founded by a developer previously known for popular open-source Node.js tools.',
      'It helped make "a preview deployment for every pull request" feel standard.',
      'It is the company behind a widely-used React meta-framework.',
      'Its CLI became famous for deploying a project with a single one-word command.',
      'It publishes and maintains Next.js.',
    ],
  },
  {
    term: 'Yak-shaving',
    category: 'Slang',
    hints: [
      'It starts with wanting to do one simple, unrelated thing.',
      '...and ends, many detours later, actually shaving a yak.',
      'As the story goes, it was popularized via an MIT AI Lab anecdote involving a cartoon and a rubber band.',
      'You are doing this when fixing a typo first requires upgrading your OS, then your package manager, then your shell.',
      'The term for a rabbit hole of prerequisite tasks blocking the task you actually wanted to do.',
    ],
  },
]

export interface SeedResult {
  inserted: number
  skipped: number
}

/**
 * Idempotent: existing terms (matched by name) are left untouched, so this
 * is safe to call more than once (e.g. re-running after adding new terms
 * to SEED_TERMS above).
 */
export async function seedTerms(): Promise<SeedResult> {
  let inserted = 0
  let skipped = 0

  for (const seedTerm of SEED_TERMS) {
    const result = await query<{ id: number }>(
      `INSERT INTO terms (term, category) VALUES ($1, $2)
       ON CONFLICT (term) DO NOTHING RETURNING id`,
      [seedTerm.term, seedTerm.category],
    )
    const id = result.rows[0]?.id
    if (!id) {
      skipped += 1
      continue
    }
    inserted += 1
    for (let i = 0; i < seedTerm.hints.length; i++) {
      await query(
        `INSERT INTO hints (term_id, hint_order, hint_text) VALUES ($1, $2, $3)`,
        [id, i + 1, seedTerm.hints[i]],
      )
    }
  }

  // Make sure day one is immediately playable.
  await rotateDailyTerm()

  return { inserted, skipped }
}
