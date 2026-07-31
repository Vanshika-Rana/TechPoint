import { createFileRoute } from '@tanstack/react-router'
import { rotateDailyTerm } from '~/lib/rotate.server'

function authorized(request: Request): boolean {
  const auth = request.headers.get('authorization')
  return auth === `Bearer ${process.env.INTERNAL_API_SECRET}`
}

export const Route = createFileRoute('/api/rotate')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!authorized(request)) {
          return new Response('Unauthorized', { status: 401 })
        }
        const result = await rotateDailyTerm()
        return Response.json(result)
      },
    },
  },
})
