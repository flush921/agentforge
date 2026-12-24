import { useState } from 'react'
import { Welcome } from './welcome'
import {
  ArrowRight,
  Eye,
  EyeOff,
  LogOut,
  Files,
  ScanLine,
  Network,
  Mic,
  Users,
  ChartNoAxesCombined,
  ShieldCheck,
} from 'lucide-react'
import { useViva, Field, Modal, IconButton, Avatar, go, Segments } from './shared'
import { judges } from '@/defense/core'
import { Face } from './shared'
import { pathFor } from './client'

export function Login({
  register = false,
  onDismiss,
}: {
  register?: boolean
  onDismiss?: () => void
}) {
  const { state, show, run, busy, notify, route } = useViva()
  const [mode, choose] = useState<'new' | 'login'>(register ? 'new' : 'login')
  const [visible, see] = useState(false)
  const join = mode === 'new'
  const hasGuest =
    state.projects.length > 0 ||
    state.campus.notes.length > 0 ||
    state.campus.practice.length > 0 ||
    state.campus.bookmarks.length > 0 ||
    state.posts.some((p) => p.saved)
  return (
    <Modal title={join ? '创建问辩账号' : '登录问辩'} width={425} onClose={onDismiss}>
      <form
        className="stack host-form"
        data-visible={visible || undefined}
        onSubmit={async (e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          const login = {
            handle: String(form.get('handle')).trim(),
            password: String(form.get('password')),
          }
          if (join && login.password !== form.get('confirm'))
            return notify('两次输入的密码不一致。', true)
          const s = await run(
            join
              ? { op: 'register', ...login, name: String(form.get('name')) }
              : { op: 'login', ...login },
          )
          if (s) {
            if (onDismiss) onDismiss()
            else show(null)
            notify((join ? '已注册，' : '欢迎回来，') + s.actor.name)
            if (route.pid && !join) go('projects')
          }
        }}
      >
        <Welcome joining={join} />
        <Segments
          label="账号操作"
          items={[
            ['login', '登录'],
            ['new', '注册'],
          ]}
          value={mode}
          choose={(v) => {
            choose(v)
            notify()
          }}
        />
        {hasGuest && (
          <div className={'callout ' + (join ? '' : 'amber')}>
            {join
              ? '当前访客的项目、笔记、练习记录和收藏都会保留。'
              : '登录已有账号后，当前访客的项目、笔记和练习将无法继续访问。注册新账号可以保留它们。'}
          </div>
        )}
        {join && (
          <Field label="昵称">
            <input
              required
              name="name"
              maxLength={20}
              placeholder="队友将看到这个名字"
              autoComplete="nickname"
            />
          </Field>
        )}
        <Field label="账号" desc="3–28 位">
          <input
            required
            name="handle"
            minLength={3}
            maxLength={28}
            pattern="[a-zA-Z0-9_]{3,28}"
            title="请输入 3 至 28 位字母、数字或下划线"
            placeholder="英文字母、数字或下划线"
            autoComplete="username"
            autoCapitalize="none"
          />
        </Field>
        <Field label="密码">
          <span className="input-affix">
            <input
              required
              type={visible ? 'text' : 'password'}
              name="password"
              minLength={8}
              maxLength={100}
              placeholder="至少 8 位"
              autoComplete={join ? 'new-password' : 'current-password'}
            />
            <IconButton
              label={visible ? '隐藏密码' : '显示密码'}
              icon={visible ? EyeOff : Eye}
              onClick={() => see(!visible)}
            />
          </span>
        </Field>
        {join && (
          <Field label="确认密码">
            <input
              required
              type={visible ? 'text' : 'password'}
              name="confirm"
              minLength={8}
              maxLength={100}
              placeholder="再次输入密码"
              autoComplete="new-password"
            />
          </Field>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? '正在处理…' : join ? '注册并进入' : '登录'}
          <ArrowRight size={16} />
        </button>
        <p className="hint">账号仅在当前站点使用。演示环境请使用单独密码。</p>
      </form>
    </Modal>
  )
}
export function Profile() {
  const {
    state: { actor },
    run,
    show,
    busy,
    notify,
    route,
  } = useViva()
  return (
    <Modal title="个人账号" width={400}>
      <div className="row wrap wb-profile-links">
        <a className="link" href={'#/people/' + actor.id}>
          公开主页
        </a>
        <a className="link" href="#/people/edit">
          编辑名片
        </a>
        <a className="link" href="#/growth/saved">
          收藏夹
        </a>
        <a className="link" href="#/inbox">
          消息
        </a>
      </div>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (
            await run({ op: 'rename', name: String(new FormData(e.currentTarget).get('name')) })
          ) {
            show(null)
            notify('昵称已更新')
          }
        }}
      >
        <div className="row">
          <Avatar name={actor.name} size={48} />
          <div>
            <h3>{actor.name}</h3>
            <p className="muted">@{actor.handle}</p>
          </div>
        </div>
        <Field label="昵称">
          <input required maxLength={20} name="name" defaultValue={actor.name} />
        </Field>
        <div className="actions apart">
          <button
            type="button"
            className="link red"
            disabled={busy}
            onClick={async () => {
              if (await run({ op: 'logout' })) {
                show(null)
                if (route.pid) go('home')
                notify('已退出账号')
              }
            }}
          >
            <LogOut size={16} />
            退出登录
          </button>
          <button className="btn primary" disabled={busy}>
            保存修改
          </button>
        </div>
      </form>
    </Modal>
  )
}
export function Help() {
  const { state, busy, show, run } = useViva()
  return (
    <Modal width={610} title="如何使用问辩" desc="从一条可能被质疑的结论，练到能解释它的依据。">
      <div className="stack">
        <div className="help-grid">
          {(
            [
              [Files, '项目材料', '上传文档、数据和带字幕的视频。暂停视频还可以识别画面里的文字。'],
              [
                ScanLine,
                '多模态分析',
                '回放分析过程，看系统从哪几段原文找出问题，哪些数字能复算。',
              ],
              [Network, '证据图谱', '点开知识点，看它连到哪些材料和问题。也可以切换到平面视图。'],
              [Mic, '答辩厅', '点击评委换题，打开投影核对原文。可以打字，或使用语音输入。'],
              [Users, '团队整改', '把没说清的地方转成任务，邀请同伴补证、互相复核。'],
              [ChartNoAxesCombined, '复盘报告', '查看回答、引文与修订前后的差异，导出训练报告。'],
            ] as const
          ).map(([Icon, title, text], i) => (
            <div key={title}>
              <h4 className="row">
                <Icon size={17} />
                {i + 1}. {title}
              </h4>
              <p>{text}</p>
            </div>
          ))}
        </div>
        <h3>更多练习方式</h3>
        <div className="help-grid">
          {[
            ['rehearse', '路演排练室', '带着幻灯片试讲。选“我当评委”，向模拟主讲提问。'],
            ['replay', '回放与推演', '沿时间轴回看发言，选一句原话，尝试另一种回答。'],
            ['academy', '答辩学院', '读课程，试做随堂练习，到资源库下载路演模板。'],
            ['academy/trail', '问辩之路', '在山水地图上点选站点，挑战排序、口述和临时打断。'],
            ['works', '作品展厅', '转动展台体验作品，进入展位和同学交流。'],
            ['growth', '成长记录', '看练习历史，选一位评委继续练。'],
          ].map(([path, name, desc]) => (
            <a key={path} href={'#/' + path} onClick={() => show(null)}>
              <h4 className="link">
                {name}
                <ArrowRight size={14} />
              </h4>
              <p>{desc}</p>
            </a>
          ))}
        </div>
        <h3>三位模拟评委</h3>
        {judges.map((j) => (
          <div className="row" key={j.id}>
            <Face id={j.id} size={45} />
            <div>
              <strong>
                {j.name} · {j.title}
              </strong>
              <p className="muted">{j.bio}</p>
            </div>
          </div>
        ))}
        <div className="callout">
          <h4 className="row">
            <ShieldCheck size={17} />
            材料与评审
          </h4>
          原文件留在本机浏览器，提取的文字与项目记录保存在当前站点，项目成员可见。访客会话保留 30
          天，清除 Cookie 后会失去访问权限。
          {state.live
            ? '启用模型会将相关片段发给已配置的模型服务。'
            : '站点未启用模型，目前使用本地规则和复算工具。'}
          所有结果仅供练习。
        </div>
        <button
          className="btn primary"
          disabled={busy}
          onClick={async () => {
            const s = await run({ op: 'example', sample: 'forge' })
            if (s?.project) {
              show(null)
              go(pathFor(s.project.id, 'room'))
            }
          }}
        >
          用真实案例练一轮
          <ArrowRight size={16} />
        </button>
      </div>
    </Modal>
  )
}
