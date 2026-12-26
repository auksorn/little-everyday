import { formatBaht } from './format'
import { formatDueDate } from './date'

export function formatShoppingListText(list) {
  if (!list) return ''
  const lines = [`🛒 ${list.emoji || ''} ${list.name}`.replace(/\s+/g, ' ').trim()]

  const pending = list.items.filter((item) => !item.picked)
  const picked = list.items.filter((item) => item.picked)

  if (!list.items.length) {
    lines.push('(ยังไม่มีรายการ)')
    return lines.join('\n')
  }

  if (pending.length) {
    if (picked.length) lines.push('')
    lines.push('ต้องซื้อ')
    for (const item of pending) {
      lines.push(`- [ ] ${item.name}`)
    }
  }

  if (picked.length) {
    if (pending.length) lines.push('')
    lines.push('หยิบแล้ว')
    for (const item of picked) {
      const detail =
        item.total || item.unitPrice
          ? ` (${item.qty} × ฿${formatBaht(item.unitPrice)} = ฿${formatBaht(item.total)})`
          : ''
      lines.push(`- [x] ${item.name}${detail}`)
    }
  }

  return lines.join('\n')
}

export function formatGoalText(goal) {
  if (!goal) return ''
  const lines = [`✅ เป้าหมาย: ${goal.title}`]
  if (goal.dueDate) lines.push(`ครบกำหนด ${formatDueDate(goal.dueDate)}`)

  if (!goal.todos.length) {
    lines.push('(ยังไม่มีสิ่งที่ต้องทำ)')
    return lines.join('\n')
  }

  const pending = goal.todos.filter((todo) => !todo.done)
  const done = goal.todos.filter((todo) => todo.done)

  if (pending.length) {
    lines.push('')
    lines.push('ต้องทำ')
    for (const todo of pending) {
      const due = todo.dueDate ? ` (ครบกำหนด ${formatDueDate(todo.dueDate)})` : ''
      lines.push(`- [ ] ${todo.text}${due}`)
    }
  }

  if (done.length) {
    lines.push('')
    lines.push('ทำแล้ว')
    for (const todo of done) {
      const due = todo.dueDate ? ` (ครบกำหนด ${formatDueDate(todo.dueDate)})` : ''
      lines.push(`- [x] ${todo.text}${due}`)
    }
  }

  return lines.join('\n')
}

export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* fall through to legacy copy */
  }

  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const copied = document.execCommand('copy')
    document.body.removeChild(textarea)
    return copied
  } catch {
    return false
  }
}

export async function shareText(text, title = '') {
  if (navigator.share) {
    try {
      await navigator.share({ title, text })
      return 'shared'
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled'
    }
  }

  const copied = await copyText(text)
  return copied ? 'copied' : 'failed'
}
