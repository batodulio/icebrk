import { useCallback, useEffect, useRef, useState } from 'react'

const UNDO_MS = 8000

interface Offer {
  message: string
  undo: () => void
  /** Runs once undo is off the table: the place for cleanup that can't be taken back. */
  commit?: () => void
}

export interface Undo {
  message: string | null
  offer: (offer: Offer) => void
  undo: () => void
}

/** Lets a host take back a cleared or replaced list for a few seconds. Show it with UndoToast. */
export function useUndo(): Undo {
  const pending = useRef<Offer | null>(null)
  const timer = useRef(0)
  const [message, setMessage] = useState<string | null>(null)

  const settle = useCallback((how: 'undo' | 'commit') => {
    window.clearTimeout(timer.current)
    const offer = pending.current
    pending.current = null
    offer?.[how]?.()
  }, [])

  // Leaving the game settles the offer.
  useEffect(() => () => settle('commit'), [settle])

  return {
    message,
    offer: useCallback((offer) => {
      settle('commit')
      pending.current = offer
      setMessage(offer.message)
      timer.current = window.setTimeout(() => {
        settle('commit')
        setMessage(null)
      }, UNDO_MS)
    }, [settle]),
    undo: useCallback(() => {
      settle('undo')
      setMessage(null)
    }, [settle]),
  }
}
