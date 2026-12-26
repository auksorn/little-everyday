const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
const weekdays = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']

export function thaiDate(date = new Date()) {
  return `วัน${weekdays[date.getDay()]} · ${date.getDate()} ${months[date.getMonth()]}`
}

export function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return 'อรุณสวัสดิ์'
  if (hour < 17) return 'สวัสดีตอนบ่าย'
  return 'สวัสดีตอนเย็น'
}

function clock(date) {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

export function relativeTime(timestamp) {
  const time = Number(timestamp)
  if (!Number.isFinite(time)) return ''

  const now = new Date()
  const date = new Date(time)
  const diff = now.getTime() - time

  if (diff >= 0 && diff < 60_000) return 'เมื่อสักครู่'
  if (diff >= 0 && diff < 3_600_000) return `${Math.max(1, Math.floor(diff / 60_000))} นาทีที่แล้ว`

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfYesterday = startOfToday - 86_400_000

  if (time >= startOfToday) return `วันนี้ ${clock(date)}`
  if (time >= startOfYesterday) return `เมื่อวาน ${clock(date)}`

  return `${date.getDate()} ${months[date.getMonth()]} ${clock(date)}`
}

export function toDateInputValue(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isValidDueDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function parseDueDate(value) {
  if (!isValidDueDate(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) return null
  return date
}

export function formatDueDate(value) {
  const date = parseDueDate(value)
  if (!date) return ''
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear() + 543}`
}

export function dueStatus(value, now = new Date()) {
  const date = parseDueDate(value)
  if (!date) return null

  const today = toDateInputValue(now)
  if (value < today) {
    return {
      state: 'overdue',
      label: `เลยกำหนด ${formatDueDate(value)}`,
      shortLabel: 'เลยกำหนด',
    }
  }
  if (value === today) {
    return { state: 'today', label: 'ครบกำหนดวันนี้', shortLabel: 'วันนี้' }
  }

  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  if (value === toDateInputValue(tomorrow)) {
    return { state: 'soon', label: 'ครบกำหนดพรุ่งนี้', shortLabel: 'พรุ่งนี้' }
  }

  return {
    state: 'upcoming',
    label: `ครบกำหนด ${formatDueDate(value)}`,
    shortLabel: formatDueDate(value),
  }
}

export function monthLabel(timestamp) {
  const time = Number(timestamp)
  if (!Number.isFinite(time)) return ''
  const date = new Date(time)
  return `${months[date.getMonth()]} ${date.getFullYear() + 543}`
}
