import { courses } from '@/defense/academy/courses'
import { library } from '@/defense/academy/library'
import { stations } from '@/defense/academy/trail'
import { BookOpen, FolderOpen, MountainSnow } from 'lucide-react'

// Loaded only when the search page opens, so a visit to the home page
// does not download lesson text or challenge data.
export const catalog = [
  ...courses.flatMap((c) =>
    c.units.map((u) => ({
      title: c.title + ' · ' + u.title,
      type: '课程',
      icon: BookOpen,
      path: 'academy/lesson/' + u.id,
      body: [c.shelf, c.tag, c.lead, u.idea, u.prompt, u.before, u.after, u.action].join(' '),
    })),
  ),
  ...stations.flatMap((c) =>
    c.drills.map((d, i) => ({
      title: c.place + ' · 第 ' + (i + 1) + ' 关 · ' + d.title,
      type: '闯关',
      icon: MountainSnow,
      path: 'academy/drill/' + d.id,
      body: [c.title, d.scene, d.task].join(' '),
    })),
  ),
  ...library.map((f) => ({
    title: f.category + ' · ' + f.title,
    type: '资源',
    icon: FolderOpen,
    path: 'academy/read/' + f.id,
    body: [f.intro, ...f.pages.flat()].join(' '),
  })),
]
