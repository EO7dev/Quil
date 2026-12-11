import * as React from 'react'
import { useAuth, useUser } from '@clerk/react'
import { syncClerkSession } from '../engine'

/** Bridges Clerk's React session into the engine auth boundary. */
export function ClerkSessionBridge(): null {
  const { isLoaded, isSignedIn, getToken, signOut } = useAuth()
  const { user } = useUser()

  const userId = user?.id ?? null
  const email = user?.primaryEmailAddress?.emailAddress
    ?? user?.emailAddresses[0]?.emailAddress
    ?? ''

  React.useEffect(() => {
    if (!isLoaded) return
    const identity = isSignedIn && userId ? { id: userId, email } : null
    syncClerkSession(identity, () => getToken(), async () => { await signOut() })
  }, [email, getToken, isLoaded, isSignedIn, signOut, userId])

  return null
}
