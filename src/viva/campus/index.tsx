import dynamic from 'next/dynamic'
import { useViva } from '../shared'
import { SearchAll } from './portal'
import { Forum, Thread } from './forum'
import { Works } from './works'
import { GrowthCenter } from './growth'
import { People, Mailbox } from './people'
const loading = () => <div className="working">正在打开…</div>
const Notes = dynamic(() => import('./notes').then((m) => m.Notes), { loading })
const Practice = dynamic(() => import('./practice').then((m) => m.PracticeRoom), { loading })
const Rehearsal = dynamic(() => import('../rehearsal').then((m) => m.Rehearsal), { loading })
const Academy = dynamic(() => import('../academy').then((m) => m.Academy), { loading })
export function CampusPage() {
  const {
    route: { section, item },
    state,
  } = useViva()
  if (!state.actor.id) return loading()
  switch (section) {
    case 'academy':
      return <Academy />
    case 'stage':
    case 'rehearse':
    case 'replay':
      return <Rehearsal />
    case 'community':
      if (item && state.posts.some((p) => p.board === 'work' && p.id === item)) return <Works />
      return <Forum />
    case 'post':
      return <Thread key={item} />
    case 'works':
    case 'reviews':
      return <Works />
    case 'people':
      return <People />
    case 'growth':
      return <GrowthCenter />
    case 'inbox':
      return <Mailbox />
    case 'notes':
      return <Notes />
    case 'practice':
      return <Practice />
    default:
      return <SearchAll />
  }
}
