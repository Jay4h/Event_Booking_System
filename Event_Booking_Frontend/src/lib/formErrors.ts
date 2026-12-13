/** One optional error message per form field. */
export type FieldErrors<T> = Partial<Record<keyof T, string>>

export function hasErrors<T>(errors: FieldErrors<T>): boolean {
  return Object.values(errors).some(Boolean)
}
