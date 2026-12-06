import type { ShoppingListItem } from './types'

const storagePrefix = 'apptrition:shopping-list:'

function storageKey(userId: string) {
  return `${storagePrefix}${userId}`
}

function isShoppingListItem(value: unknown): value is ShoppingListItem {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return typeof item.id === 'string'
    && typeof item.name === 'string'
    && typeof item.checked === 'boolean'
}

export function getShoppingList(userId: string): ShoppingListItem[] {
  let stored: string | null
  try {
    stored = localStorage.getItem(storageKey(userId))
  } catch (error) {
    throw new Error('The shopping list could not be loaded from this browser.', { cause: error })
  }
  if (!stored) return []

  try {
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed) || !parsed.every(isShoppingListItem)) {
      throw new Error('The saved shopping list has an invalid format.')
    }
    return parsed
  } catch (error) {
    throw new Error('The shopping list could not be read because the saved data is invalid.', { cause: error })
  }
}

export function saveShoppingList(userId: string, items: ShoppingListItem[]): void {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(items))
  } catch (error) {
    throw new Error('The shopping list could not be saved in this browser.', { cause: error })
  }
}
