import { caseStudy } from './content/case-study.ts'
import { cv } from './content/cv.ts'
import { home, stops, type Stop } from './content/home.ts'

/** Everything that can be selected, in the order the list and the document show it. */
export const ITEM_IDS = [
  'about',
  'tesco',
  'blackrock',
  'ge-healthcare',
  'tesco-routing-platform',
  'ishares-fund-screener',
  'ishares-core-builder',
  'case-study',
  'problem',
  'built',
  'demo',
  'decisions',
  'bug',
  'kartyavar',
  'calorie-counter',
  'pitlane',
  'open-source',
  'contact',
] as const

export type ItemId = (typeof ITEM_IDS)[number]
export type StopId = 'tesco' | 'blackrock' | 'ge-healthcare'
export type GroupId = 'career' | 'work' | 'case' | 'projects'

/** Names that links written for earlier versions used. */
export const ALIASES: Record<string, ItemId> = { work: 'tesco-routing-platform', projects: 'kartyavar' }

/**
 * What an item is on the map. It decides the icon and where the map goes: to the illustration for the
 * area, to the trip for the route, and for the rest to the item's office, or to all three if it has none.
 */
export type Kind = 'map' | 'point' | 'area' | 'route' | 'text'

export type Item = {
  id: ItemId
  group: GroupId | null
  title: string
  meta?: string
  kind: Kind
  /** The office this item belongs to, which is marked on the map while it is selected. */
  stop?: StopId
  /** Everything the item says, for search. */
  text: string
}

export const GROUPS: Record<GroupId, string> = {
  career: 'Career',
  work: home.work.label,
  case: 'Case study',
  projects: home.projects.label,
}

/** The offices in the order the list shows them: the newest first. */
export const STOPS = stops.toReversed() as (Stop & { id: StopId })[]

const [tescoWork, screener, coreBuilder] = home.work.items
const [kartyavar, calorieCounter, pitlane] = home.projects.items
export const openSource = cv.projects.find((project) => project.href === null)!
const experience = (id: string) =>
  cv.experience
    .find((job) => job.id === id)!
    .bullets.flat()
    .join('')

const list: Item[] = [
  {
    id: 'about',
    group: null,
    title: cv.name,
    kind: 'map',
    text: [home.hero.label, home.hero.headline, home.hero.paragraph].join(' '),
  },
  ...STOPS.map(
    (stop): Item => ({
      id: stop.id,
      group: 'career',
      title: stop.marker[0],
      meta: stop.marker[1],
      kind: 'point',
      stop: stop.id,
      text: [stop.title, stop.text, experience(stop.id)].join(' · '),
    }),
  ),
  ...[
    { id: 'tesco-routing-platform', item: tescoWork, stop: 'tesco' },
    { id: 'ishares-fund-screener', item: screener, stop: 'blackrock' },
    { id: 'ishares-core-builder', item: coreBuilder, stop: 'blackrock' },
  ].map(
    ({ id, item, stop }): Item => ({
      id: id as ItemId,
      group: 'work',
      title: item.title,
      kind: 'point',
      stop: stop as StopId,
      text: [item.role, item.text].join(' · '),
    }),
  ),
  {
    id: 'case-study',
    group: 'case',
    title: caseStudy.headline,
    kind: 'point',
    stop: 'tesco',
    text: [
      caseStudy.introduction,
      ...caseStudy.figures.flatMap((f) => [f.figure, f.label]),
      ...caseStudy.facts.flatMap((f) => [f.label, f.value]),
    ].join(' '),
  },
  { id: 'problem', group: 'case', title: caseStudy.problem.heading, kind: 'text', stop: 'tesco', text: caseStudy.problem.text },
  { id: 'built', group: 'case', title: caseStudy.built.heading, kind: 'area', stop: 'tesco', text: caseStudy.built.text },
  { id: 'demo', group: 'case', title: caseStudy.demo.heading, kind: 'route', text: caseStudy.demo.text },
  {
    id: 'decisions',
    group: 'case',
    title: caseStudy.decisions.heading,
    kind: 'text',
    stop: 'tesco',
    text: caseStudy.decisions.items.flatMap((d) => [d.title, d.text]).join(' '),
  },
  {
    id: 'bug',
    group: 'case',
    title: caseStudy.bug.heading,
    kind: 'text',
    stop: 'tesco',
    text: caseStudy.bug.before + caseStudy.bug.link.label + caseStudy.bug.after,
  },
  ...[
    { id: 'kartyavar', item: kartyavar },
    { id: 'calorie-counter', item: calorieCounter },
    { id: 'pitlane', item: pitlane },
  ].map(
    ({ id, item }): Item => ({
      id: id as ItemId,
      group: 'projects',
      title: item.title,
      kind: 'text',
      text: [item.text, item.stack].join(' '),
    }),
  ),
  { id: 'open-source', group: 'projects', title: openSource.name, kind: 'text', text: openSource.text },
  {
    id: 'contact',
    group: null,
    title: home.contact.heading,
    kind: 'text',
    text: [home.contact.email, ...home.contact.links.map((link) => link.label)].join(' '),
  },
]

export const ITEMS = list
export const ITEM = Object.fromEntries(list.map((item) => [item.id, item])) as Record<ItemId, Item>

/** The list as it is shown: single items and named groups, in order. */
export const OUTLINE = list.reduce<({ group: null; items: [Item] } | { group: GroupId; items: Item[] })[]>((rows, item) => {
  const last = rows.at(-1)
  if (item.group && last?.group === item.group) last.items.push(item)
  else rows.push(item.group ? { group: item.group, items: [item] } : { group: null, items: [item] })
  return rows
}, [])
