// @ts-nocheck
const DEFAULT_STORAGE_KEY = 'purple-game-sound-enabled'

export const GAME_SOUND_FILES = Object.freeze({
  select: 'ui-select.wav',
  success: 'success.wav',
  error: 'error.wav',
  complete: 'complete.wav',
  start: 'start.wav',
})

const DEFAULT_THROTTLE_MS = Object.freeze({
  select: 35,
  success: 75,
  error: 140,
  complete: 450,
  start: 250,
})

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

function readStoredEnabled(storageKey, fallback) {
  try {
    const storedValue = globalThis.localStorage?.getItem(storageKey)
    if (storedValue === 'true') {
      return true
    }
    if (storedValue === 'false') {
      return false
    }
  } catch {
    return fallback
  }
  return fallback
}

function writeStoredEnabled(storageKey, enabled) {
  try {
    globalThis.localStorage?.setItem(storageKey, String(enabled))
  } catch {
    return
  }
}

function resolveBaseUrl(baseUrl) {
  if (baseUrl instanceof URL) {
    return baseUrl
  }
  const documentBase = globalThis.document?.baseURI ?? 'http://localhost/'
  return new URL(baseUrl ?? './sounds/', documentBase)
}

export function createGameSound(options = {}) {
  const soundFiles = { ...GAME_SOUND_FILES, ...(options.sounds ?? {}) }
  const throttleMs = { ...DEFAULT_THROTTLE_MS, ...(options.throttleMs ?? {}) }
  const baseUrl = resolveBaseUrl(options.baseUrl)
  const storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY
  const masterVolume = clamp(options.volume ?? 0.65, 0, 1)
  const AudioContextClass =
    globalThis.window?.AudioContext ?? globalThis.window?.webkitAudioContext ?? null
  const soundUrls = new Map(
    Object.entries(soundFiles).map(([event, file]) => [event, new URL(file, baseUrl).href]),
  )
  const encodedBuffers = new Map()
  const encodedRequests = new Map()
  const decodedBuffers = new Map()
  const decodeRequests = new Map()
  const activeSources = new Set()
  const lastPlayedAt = new Map()

  let enabled = readStoredEnabled(storageKey, options.enabledByDefault ?? true)
  let audioContext = null
  let masterGain = null
  let preloadRequested = false
  let destroyed = false

  function ensureContext() {
    if (destroyed || !AudioContextClass) {
      return null
    }
    if (audioContext) {
      return audioContext
    }
    try {
      audioContext = new AudioContextClass()
      masterGain = audioContext.createGain()
      masterGain.gain.value = masterVolume
      masterGain.connect(audioContext.destination)
      return audioContext
    } catch {
      audioContext = null
      masterGain = null
      return null
    }
  }

  function fetchSound(event) {
    const url = soundUrls.get(event)
    if (!url) {
      return Promise.resolve(null)
    }
    if (encodedBuffers.has(event)) {
      return Promise.resolve(encodedBuffers.get(event))
    }
    if (encodedRequests.has(event)) {
      return encodedRequests.get(event)
    }

    const request = globalThis
      .fetch(url)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Unable to load ${url}: ${response.status}`)
        }
        return response.arrayBuffer()
      })
      .then((buffer) => {
        encodedBuffers.set(event, buffer)
        return buffer
      })
      .catch((error) => {
        console.warn('[purple-game-ui] Sound asset could not be loaded.', error)
        return null
      })
      .finally(() => {
        encodedRequests.delete(event)
      })

    encodedRequests.set(event, request)
    return request
  }

  function decodeSound(event) {
    if (decodedBuffers.has(event)) {
      return Promise.resolve(decodedBuffers.get(event))
    }
    if (decodeRequests.has(event)) {
      return decodeRequests.get(event)
    }

    const activeContext = ensureContext()
    if (!activeContext) {
      return Promise.resolve(null)
    }

    const request = fetchSound(event)
      .then((buffer) => {
        if (!buffer) {
          return null
        }
        return new Promise((resolve, reject) => {
          activeContext.decodeAudioData(
            buffer.slice(0),
            (decodedBuffer) => resolve(decodedBuffer),
            (error) => reject(error),
          )
        })
      })
      .then((decodedBuffer) => {
        if (decodedBuffer) {
          decodedBuffers.set(event, decodedBuffer)
        }
        return decodedBuffer
      })
      .catch((error) => {
        console.warn('[purple-game-ui] Sound asset could not be decoded.', error)
        return null
      })
      .finally(() => {
        decodeRequests.delete(event)
      })

    decodeRequests.set(event, request)
    return request
  }

  function preload() {
    preloadRequested = true
    if (!enabled || destroyed) {
      return Promise.resolve([])
    }
    return Promise.all(Object.keys(soundFiles).map(fetchSound))
  }

  function unlock() {
    if (!enabled || destroyed) {
      return
    }
    const activeContext = ensureContext()
    if (!activeContext) {
      return
    }
    if (activeContext.state !== 'running') {
      activeContext.resume().catch(() => {})
    }
    if (preloadRequested) {
      void Promise.all(Object.keys(soundFiles).map(decodeSound))
    }
  }

  async function play(event, playOptions = {}) {
    if (!enabled || destroyed || !soundFiles[event]) {
      return false
    }

    const now = globalThis.performance?.now?.() ?? Date.now()
    const minimumGap = throttleMs[event] ?? 60
    const previousPlay = lastPlayedAt.get(event) ?? Number.NEGATIVE_INFINITY
    if (!playOptions.force && now - previousPlay < minimumGap) {
      return false
    }
    lastPlayedAt.set(event, now)

    const activeContext = ensureContext()
    if (!activeContext) {
      return false
    }
    if (activeContext.state !== 'running') {
      try {
        await activeContext.resume()
      } catch {
        return false
      }
    }

    const decodedBuffer = await decodeSound(event)
    if (!decodedBuffer || destroyed || !masterGain || !enabled) {
      return false
    }

    try {
      const source = activeContext.createBufferSource()
      const gain = activeContext.createGain()
      source.buffer = decodedBuffer
      gain.gain.value = clamp(playOptions.volume ?? 1, 0, 1)
      source.connect(gain)
      gain.connect(masterGain)
      source.addEventListener('ended', () => {
        activeSources.delete(source)
        source.disconnect()
        gain.disconnect()
      })
      activeSources.add(source)
      source.start()
      return true
    } catch {
      return false
    }
  }

  function setEnabled(nextEnabled) {
    if (destroyed) {
      return false
    }
    enabled = Boolean(nextEnabled)
    writeStoredEnabled(storageKey, enabled)
    if (enabled) {
      unlock()
      void preload()
    } else {
      for (const source of activeSources) {
        try {
          source.stop()
        } catch {
          continue
        }
      }
      activeSources.clear()
    }
    return enabled
  }

  function toggle() {
    const nextEnabled = setEnabled(!enabled)
    if (nextEnabled) {
      void play('select', { force: true })
    }
    return nextEnabled
  }

  function bindUnlock(target: EventTarget | null = globalThis.window) {
    if (!target?.addEventListener) {
      return () => {}
    }

    let listening = true
    const handleUnlock = () => {
      unlock()
      cleanup()
    }
    const cleanup = () => {
      if (!listening) {
        return
      }
      listening = false
      target.removeEventListener('pointerdown', handleUnlock)
      target.removeEventListener('keydown', handleUnlock)
    }

    target.addEventListener('pointerdown', handleUnlock, { passive: true })
    target.addEventListener('keydown', handleUnlock)
    return cleanup
  }

  function destroy() {
    if (destroyed) {
      return
    }
    destroyed = true
    for (const source of activeSources) {
      try {
        source.stop()
      } catch {
        continue
      }
    }
    activeSources.clear()
    decodedBuffers.clear()
    encodedBuffers.clear()
    if (audioContext) {
      audioContext.close().catch(() => {})
      audioContext = null
      masterGain = null
    }
  }

  return {
    get enabled() {
      return enabled
    },
    get supported() {
      return Boolean(AudioContextClass)
    },
    setEnabled,
    toggle,
    play,
    preload,
    unlock,
    bindUnlock,
    destroy,
  }
}
