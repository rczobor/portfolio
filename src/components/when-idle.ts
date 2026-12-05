/**
 * Runs `task` once the browser has nothing more urgent to do, so that work nobody is
 * waiting for never delays the page. Returns a function that cancels it.
 */
export function whenIdle(task: () => void): () => void {
  if ('requestIdleCallback' in window) {
    const handle = requestIdleCallback(task, { timeout: 2000 })
    return () => cancelIdleCallback(handle)
  }
  // Safari has no requestIdleCallback.
  const handle = setTimeout(task, 200)
  return () => clearTimeout(handle)
}
