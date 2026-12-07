import { describe, expect, it } from 'vitest'
import { formatDate, formatDecimal, formatNumber } from './format'

describe('formatDate', () => {
  it('keeps every month, including the ones that contain "de"', () => {
    const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
    months.forEach((month, index) => {
      const iso = new Date(2026, index, 7, 12).toISOString()
      expect(formatDate(iso)).toBe(`07/${month}/2026`)
    })
  })
})

describe('formatNumber', () => {
  it('formats with the pt-BR thousands separator', () => {
    expect(formatNumber(1500)).toBe('1.500')
  })
})

describe('formatDecimal', () => {
  it('shows two decimals with the pt-BR comma', () => {
    expect(formatDecimal(2.3095)).toBe('2,31')
    expect(formatDecimal(2)).toBe('2,00')
  })
})
