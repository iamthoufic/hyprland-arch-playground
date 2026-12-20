import { useSys } from '../lib/store'

/** mako-style notifications, top-right. Click to dismiss. */
export function Notifications() {
  const list = useSys((s) => s.notifications)
  return (
    <div className="notifs">
      {list.map((n) => (
        <div key={n.id} className={`notif ${n.urgency}`} onClick={() => useSys.getState().dismiss(n.id)}>
          <div className="notif-title">{n.title}</div>
          {n.body && <div className="notif-body">{n.body}</div>}
        </div>
      ))}
    </div>
  )
}
