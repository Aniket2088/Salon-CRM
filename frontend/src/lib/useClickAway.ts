import { useEffect, type RefObject } from 'react'

export function useClickAway(
  ref: RefObject<HTMLElement | null>,
  onAway: () => void,
  active = true,
) {
  useEffect(() => {
    if (!active) return
    const handler = (event: MouseEvent | TouchEvent) => {
      const element = ref.current
      if (!element) return
      if (event.target instanceof Node && !element.contains(event.target)) {
        onAway()
      }
    }
    document.addEventListener('mousedown', handler)
    document.addEventListener('touchstart', handler)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('touchstart', handler)
    }
  }, [ref, onAway, active])
}
