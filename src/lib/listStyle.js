export const listTones = [
  { key: 'sage', label: 'เขียวเซจ', ring: '#6d8b74' },
  { key: 'peach', label: 'พีช', ring: '#d98f65' },
  { key: 'butter', label: 'เนย', ring: '#c3a045' },
  { key: 'sky', label: 'ฟ้า', ring: '#6f97ab' },
  { key: 'lilac', label: 'ลาเวนเดอร์', ring: '#8d7bb0' },
  { key: 'rose', label: 'กุหลาบ', ring: '#bd7f89' },
]

const toneMap = new Map(listTones.map((tone) => [tone.key, tone]))

export const listEmojis = [
  { char: '🛍️', label: 'ถุงช้อปปิ้ง' },
  { char: '🛒', label: 'รถเข็น' },
  { char: '🥗', label: 'ของกิน' },
  { char: '🍎', label: 'ผลไม้' },
  { char: '🥛', label: 'นม' },
  { char: '🍞', label: 'ขนมปัง' },
  { char: '🧺', label: 'ตะกร้า' },
  { char: '🧴', label: 'ของใช้ส่วนตัว' },
  { char: '🧼', label: 'สบู่' },
  { char: '🧻', label: 'ทิชชู่' },
  { char: '💊', label: 'ยา' },
  { char: '💄', label: 'เครื่องสำอาง' },
  { char: '🎁', label: 'ของฝาก' },
  { char: '🎉', label: 'ปาร์ตี้' },
  { char: '🌱', label: 'ต้นไม้' },
  { char: '🐾', label: 'สัตว์เลี้ยง' },
  { char: '☕', label: 'กาแฟ' },
  { char: '🍪', label: 'ขนม' },
  { char: '🏠', label: 'ของใช้ในบ้าน' },
  { char: '🚗', label: 'เดินทาง' },
  { char: '📚', label: 'หนังสือ' },
  { char: '🧸', label: 'ของเล่น' },
  { char: '✈️', label: 'ท่องเที่ยว' },
  { char: '✨', label: 'อื่น ๆ' },
]

export function colorFor(name = '') {
  let sum = 0
  for (const char of String(name)) sum += char.codePointAt(0) || 0
  return listTones[sum % listTones.length].key
}

export function normalizeColor(value, name = '') {
  return toneMap.has(value) ? value : colorFor(name)
}

export function toneMeta(key) {
  return toneMap.get(key) || listTones[0]
}
