import type { Metadata } from 'next'
import './wenbian.css'
import '@/viva/home.css'
import '@/viva/project.css'
import '@/viva/room.css'
import '@/viva/team.css'
import '@/viva/gallery.css'
import '@/viva/analysis-board.css'
import '@/viva/forge-edits.css'
import '@/viva/celadon.css'
import '@/viva/lake.css'
import '@/viva/liquid.css'
import '@/viva/campus/campus.css'
import '@/viva/campus/spaces.css'
import '@/viva/campus/notebook.css'
import '@/viva/campus/compact.css'

export const metadata: Metadata = {
  title: '问辩 · AI 项目预答辩',
  description:
    '导入项目材料，在三位模拟评委的追问中核查数据、练习答辩、协作改进。记录笔记，分享作品，和同学互评。',
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  )
}
