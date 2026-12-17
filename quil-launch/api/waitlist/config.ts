import { registration, response } from '../../server/common.js'

export function GET() {
  return response(200, { enabled: registration.safeParse(process.env).success, privacyUrl: '/privacy' })
}
