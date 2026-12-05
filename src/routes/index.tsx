import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: 'Róbert Czobor | Senior Frontend Engineer' }] }),
  component: Home,
})

function Home() {
  return (
    <main>
      <h1>Róbert Czobor</h1>
    </main>
  )
}
