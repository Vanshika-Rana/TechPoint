import { createFileRoute } from '@tanstack/react-router'
import { seedTerms } from '~/lib/seed.server'

function authorized(request: Request): boolean {
  const auth = request.headers.get('authorization')
  return auth === `Bearer ${process.env.INTERNAL_API_SECRET}`
}

export const Route = createFileRoute('/api/seed')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!authorized(request)) {
          return new Response('Unauthorized', { status: 401 })
        }
        const result = await seedTerms()
        return Response.json(result)
      },
    },
  },
})
