const formatter = new Intl.NumberFormat('th-TH', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

export function formatBaht(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '0'
  return formatter.format(number)
}
