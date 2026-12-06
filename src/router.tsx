import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

const canTellPagesApart =
  typeof document !== 'undefined' && CSS.supports('selector(:active-view-transition-type(page))')

export function getRouter() {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    // As on the host, where /Work/… has no page: otherwise the 404 page it sends would turn
    // into the page once React starts.
    caseSensitive: true,
    // A change of page is a View Transition (see "Page transitions" in styles.css). Not the
    // first load, and not a move within a page, which only a browser with transition types
    // lets the router tell apart, so any other browser simply changes the page.
    defaultViewTransition: canTellPagesApart && {
      types: ({ fromLocation, pathChanged }) => (fromLocation && pathChanged ? ['page'] : false),
    },
  })
  if (canTellPagesApart) {
    // The page being left, before the browser takes its picture.
    router.subscribe('onBeforeLoad', carryWhatIsOnScreen)
    // The page arrived at, once it has scrolled to its place.
    router.subscribe('onRendered', carryWhatIsOnScreen)
  }
  return router
}

/**
 * Leaves out of a page transition what is off screen. The stylesheet names what a
 * transition carries from one page to the other, each by its `data-carried`: the site's
 * header, which holds still, and the Tesco row of the work list, which moves into the case
 * study's header. The browser moves a named element from wherever it was, so one that is
 * off screen gives up its name here and changes with the page.
 */
function carryWhatIsOnScreen() {
  for (const element of document.querySelectorAll<HTMLElement>('[data-carried]')) {
    const { top, bottom } = element.getBoundingClientRect()
    element.style.viewTransitionName = bottom > 0 && top < innerHeight ? '' : 'none'
  }
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
