import { FSWatcher } from 'chokidar'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import { warn } from '../../../src/utils/command-helpers.js'
import { warnOnLockedFileErrors } from '../../../src/utils/watcher-errors.js'

vi.mock('../../../src/utils/command-helpers.js', () => ({ warn: vi.fn() }))

const fsError = (code: string, message: string) => Object.assign(new Error(message), { code })

describe('warnOnLockedFileErrors', () => {
  beforeEach(() => {
    vi.mocked(warn).mockClear()
  })

  // Without an `error` listener, emitting `error` throws. That is what takes the CLI down
  // when chokidar can't watch a locked file.
  test('an error event with no listener throws', () => {
    const watcher = new FSWatcher()

    expect(() => watcher.emit('error', fsError('EBUSY', 'EBUSY: resource busy or locked'))).toThrow('EBUSY')
  })

  test.each(['EBUSY', 'EPERM'])('warns instead of throwing on %s', (code) => {
    const watcher = warnOnLockedFileErrors(new FSWatcher())
    const message = `${code}: resource busy or locked, watch 'C:\project\public\images\photo.heic'`

    expect(() => watcher.emit('error', fsError(code, message))).not.toThrow()
    expect(warn).toHaveBeenCalledOnce()
    expect(vi.mocked(warn).mock.calls[0][0]).toContain(message)
  })

  test('keeps delivering events after a locked file error', () => {
    const watcher = warnOnLockedFileErrors(new FSWatcher())
    const onChange = vi.fn()
    watcher.on('change', onChange)

    watcher.emit('error', fsError('EBUSY', 'EBUSY: resource busy or locked'))
    watcher.emit('change', 'file.txt')

    expect(onChange).toHaveBeenCalledWith('file.txt')
  })

  test.each([
    ['EMFILE', 'EMFILE: too many open files'],
    ['EACCES', 'EACCES: permission denied'],
    [undefined, 'something else broke'],
  ])('rethrows other errors (%s)', (code, message) => {
    const watcher = warnOnLockedFileErrors(new FSWatcher())
    const error = code === undefined ? new Error(message) : fsError(code, message)

    expect(() => watcher.emit('error', error)).toThrow(error)
    expect(warn).not.toHaveBeenCalled()
  })
})
