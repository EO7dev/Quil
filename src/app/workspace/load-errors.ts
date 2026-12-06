// src/app/workspace/load-errors.ts
// SCR-008 recovery copy: every PersistenceError code gets a distinct message
// AND a concrete remedy (an action the user can take), per the phase gate.

import { PersistenceError } from '../../persistence'

export function describeLoadError(err: unknown): string {
  if (err instanceof PersistenceError) {
    switch (err.code) {
      case 'FUTURE_SCHEMA':
        return 'This project was saved by a newer version of Quil, so it cannot be opened here. Remedy: update the app to the latest version and retry, or export the project from the newer version.'
      case 'CORRUPT_SNAPSHOT':
        return 'The saved project data is damaged and no intact backup snapshot could be restored. Remedy: retry the load; if it fails again, the project cannot be recovered from this browser and you will need to start a new project.'
      case 'STALE_BASE':
        return 'The saved changes could not be replayed onto the project snapshot. Remedy: retry the load; if it fails again, open the project from the Projects list, which loads the last intact snapshot.'
      default:
        return 'The project could not be loaded from browser storage. Remedy: retry the load.'
    }
  }
  if (err instanceof Error && /timed out/i.test(err.message)) {
    return 'Loading the project from browser storage timed out. Remedy: retry the load.'
  }
  return 'The project could not be loaded from browser storage. Remedy: retry the load.'
}
