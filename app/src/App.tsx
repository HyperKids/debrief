import { useRoute } from './router'
import { Demo } from './story/Demo'
import { Arrive } from './story/Arrive'
import { ResidentApp } from './app/ResidentApp'
import { ResidentLock } from './app/ResidentLock'
import { Attending } from './attending/Attending'
import { Tour } from './tour/Tour'
import { About } from './About'
import { Pitch } from './pitch/Pitch'
import { Integration } from './integration/Integration'

export function App() {
  const [root, ...rest] = useRoute()
  if (root === 'app') return (
    <ResidentLock>
      <ResidentApp path={rest} />
    </ResidentLock>
  )
  if (root === 'attending') return <Attending />
  if (root === 'integration') return <Integration />
  if (root === 'pitch') return <Pitch />
  if (root === 'tour') return <Tour />
  if (root === 'about') return <About />
  if (root === 'arrive') return <Arrive />
  const query = new URLSearchParams(location.search)
  const present = root === 'story' && query.has('present')
  const fromMorning = present && query.get('from') === 'morning'
  const embedded = fromMorning && query.has('embed') && window.parent !== window
  return <Demo key={root + location.search} home={!root} autoplay={root === 'story' && query.has('play')} present={present} fromMorning={fromMorning}
    embedded={embedded} dev={!present && query.has('dev')} />
}
