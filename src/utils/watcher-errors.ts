import type { FSWatcher } from 'chokidar'

import { warn } from './command-helpers.js'

// Windows reports these when another process (an indexer, antivirus, a sync client) locks a file.
const LOCKED_FILE_ERROR_CODES = new Set(['EBUSY', 'EPERM'])

/**
 * Chokidar emits `error` when it can't watch a path, and Node throws it when nothing listens, which exits the CLI.
 * A locked file only means that one path is skipped. Other errors are rethrown, as they are without a listener.
 */
export const warnOnLockedFileErrors = <T extends Pick<FSWatcher, 'on'>>(watcher: T): T => {
  watcher.on('error', (error) => {
    if (error instanceof Error && LOCKED_FILE_ERROR_CODES.has((error as NodeJS.ErrnoException).code ?? '')) {
      warn(`Skipping a path that is locked by another process. Changes to it won't be picked up (${error.message})`)
      return
    }

    throw error
  })

  return watcher
}
