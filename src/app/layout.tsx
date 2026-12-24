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
import '@/viva/night.css'
import '@/viva/model-session.css'

export const metadata: Metadata = {
  title: '问辩 · AI 项目答辩与实训',
  description:
    '导入项目材料，练路演、当评委、回看分歧。通过三位模拟评委的追问协作改进，在问辩学院学习，与同学分享作品。',
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('wb:theme')==='night') document.documentElement.dataset.theme='night'}catch{}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
