
import {
  AvailabilityKind,
  DayStatus,
} from "@prisma/client"

const MIN_YEAR = 2000
const MAX_YEAR = 2100

export function getFormString(
  formData: FormData,
  key: string,
): string {
  const value = formData.get(key)

  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Invalid or missing ${key}.`)
  }

  return value.trim()
}

export function getOptionalFormString(
  formData: FormData,
  key: string,
): string | null {
  const value = formData.get(key)

  if (value === null) return null

  if (typeof value !== "string") {
    throw new Error(`Invalid ${key}.`)
  }

  return value.trim() || null
}

export function getInteger(
  formData: FormData,
  key: string,
  defaultValue?: number,
): number {
  const raw = formData.get(key)

  if ((raw === null || raw === "") && defaultValue !== undefined) {
    if (!Number.isSafeInteger(defaultValue)) {
      throw new Error(`Invalid default value for ${key}.`)
    }

    return defaultValue
  }

  if (typeof raw !== "string" || raw.trim() === "") {
    throw new Error(`Enter a valid ${key}.`)
  }

  const value = Number(raw.trim())

  if (!Number.isSafeInteger(value)) {
    throw new Error(`Enter a valid ${key}.`)
  }

  return value
}

export function validatePeriod(
  year: number,
  month: number,
): void {
  validateYear(year)

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Invalid roster year or month.")
  }
}

export function parseDateOnly(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null
  }

  const date = new Date(`${value}T00:00:00.000Z`)

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null
  }

  return date
}

export function validateActionDate(value: string): Date {
  const date = parseDateOnly(value)

  if (!date) {
    throw new Error("Enter a valid date in YYYY-MM-DD format.")
  }

  return date
}

export function validateDateInMonth(
  value: string,
  year: number,
  month: number,
): Date {
  validatePeriod(year, month)

  const date = validateActionDate(value)

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month
  ) {
    throw new Error(
      "The selected date does not belong to this roster month.",
    )
  }

  return date
}

export function validateYear(year: number): void {
  if (
    !Number.isInteger(year) ||
    year < MIN_YEAR ||
    year > MAX_YEAR
  ) {
    throw new Error("Invalid year.")
  }
}

export function getAvailabilityKind(
  value: string,
): AvailabilityKind {
  const values: string[] = Object.values(AvailabilityKind)

  if (!values.includes(value)) {
    throw new Error("Invalid availability type.")
  }

  return value as AvailabilityKind
}

export function getDayStatus(value: string): DayStatus {
  const values: string[] = Object.values(DayStatus)

  if (!values.includes(value)) {
    throw new Error("Invalid roster day status.")
  }

  return value as DayStatus
}
