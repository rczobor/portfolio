const THEMES = ['system', 'light', 'dark'] as const
type Theme = (typeof THEMES)[number]

const STORAGE_KEY = 'theme'

/**
 * Runs in the page's head before anything is painted, so a stored choice never flashes the
 * other theme first. Without a stored choice the page follows the system, in CSS alone.
 */
export const applyStoredTheme = `try{var t=localStorage.getItem('${STORAGE_KEY}');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`

function currentTheme(): Theme {
  const theme = document.documentElement.dataset.theme
  return theme === 'light' || theme === 'dark' ? theme : 'system'
}

function nextTheme() {
  const next = THEMES[(THEMES.indexOf(currentTheme()) + 1) % THEMES.length]
  if (next === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = next
  try {
    if (next === 'system') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Storage can be blocked. The choice then lasts until the page is left.
  }
}

const ICONS: Record<Theme, React.ReactNode> = {
  system: (
    <>
      <rect x="3" y="4" width="18" height="12" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  light: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  dark: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
}

// Which icon and name show is decided in CSS from the attribute on <html>, not in React:
// the stored choice is not known when the page is prerendered.
const SHOWN: Record<Theme, string> = {
  system: 'in-data-theme:hidden',
  light: 'hidden in-data-[theme=light]:inline',
  dark: 'hidden in-data-[theme=dark]:inline',
}

/** One button that steps through system, light and dark. It needs JavaScript, so it hides without. */
export function ThemeToggle() {
  return (
    <button
      type="button"
      onClick={nextTheme}
      className="inline-flex size-11 cursor-pointer items-center justify-center hover:text-accent noscript:hidden"
    >
      {THEMES.map((theme) => (
        <span key={theme} className={SHOWN[theme]}>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 fill-none stroke-current stroke-[1.75]"
            strokeLinecap="square"
          >
            {ICONS[theme]}
          </svg>
          <span className="sr-only">Theme: {theme}</span>
        </span>
      ))}
    </button>
  )
}
