import { formatSupabaseError } from '../lib/supabaseError'
import { supabase, supabaseConfigurationError } from '../lib/supabase'
import { getShoppingList } from '../Shopping_List/shoppingListStore'

export type NotificationKind = 'welcome' | 'recipe_added' | 'recipe_followup' | 'shopping_reminder'

export interface Notification {
  id: string
  kind: NotificationKind
  title: string
  message: string
  createdAt: string
  recipeId: number | null
  myRecipeId: number | null
}

export interface NewNotification {
  eventKey?: string
  kind: NotificationKind
  title: string
  message: string
  recipeId?: number | null
  myRecipeId?: number | null
}

type StoredNotificationState = {
  notifications: Notification[]
  dismissedIds: string[]
}

type PlannedRecipe = {
  id: number
  recipe_id: number | null
  status: string | null
  date_to_try: string | null
  recipe: { Name: string | null } | null
}

type UnratedRecipe = {
  id: number
  recipe_id: number | null
  recipe: { Name: string | null } | null
}

const notificationStoragePrefix = 'apptrition:notifications:v1:'
const notificationKinds: NotificationKind[] = ['welcome', 'recipe_added', 'recipe_followup', 'shopping_reminder']

function requireSupabase() {
  if (!supabase) throw new Error(supabaseConfigurationError)
  return supabase
}

function notificationStorageKey(userId: string) {
  return `${notificationStoragePrefix}${userId}`
}

function isNotification(value: unknown): value is Notification {
  if (!value || typeof value !== 'object') return false
  const notification = value as Record<string, unknown>
  return typeof notification.id === 'string'
    && notificationKinds.includes(notification.kind as NotificationKind)
    && typeof notification.title === 'string'
    && typeof notification.message === 'string'
    && typeof notification.createdAt === 'string'
    && (typeof notification.recipeId === 'number' || notification.recipeId === null)
    && (typeof notification.myRecipeId === 'number' || notification.myRecipeId === null)
}

function readNotificationState(userId: string): StoredNotificationState {
  let stored: string | null
  try {
    stored = localStorage.getItem(notificationStorageKey(userId))
  } catch (error) {
    throw new Error('Notifications could not be loaded from this browser.', { cause: error })
  }
  if (!stored) return { notifications: [], dismissedIds: [] }

  try {
    const parsed: unknown = JSON.parse(stored)
    if (
      typeof parsed !== 'object' || parsed === null ||
      !Array.isArray((parsed as StoredNotificationState).notifications) ||
      !(parsed as StoredNotificationState).notifications.every(isNotification) ||
      !Array.isArray((parsed as StoredNotificationState).dismissedIds) ||
      !(parsed as StoredNotificationState).dismissedIds.every(id => typeof id === 'string')
    ) {
      throw new Error('The saved notification data has an invalid format.')
    }
    return parsed as StoredNotificationState
  } catch (error) {
    throw new Error('Notifications could not be read because the saved data is invalid.', { cause: error })
  }
}

function writeNotificationState(userId: string, state: StoredNotificationState) {
  try {
    localStorage.setItem(notificationStorageKey(userId), JSON.stringify(state))
  } catch (error) {
    throw new Error('Notifications could not be saved in this browser.', { cause: error })
  }
}

function localDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export async function getNotifications(userId: string): Promise<Notification[]> {
  const state = readNotificationState(userId)
  return state.notifications
    .filter(notification => !state.dismissedIds.includes(notification.id))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

export async function addNotification(userId: string, input: NewNotification): Promise<void> {
  const eventKey = input.eventKey ?? `${input.kind}:${crypto.randomUUID()}`
  const state = readNotificationState(userId)
  if (state.notifications.some(notification => notification.id === eventKey)) return
  state.notifications.unshift({
    id: eventKey,
    kind: input.kind,
    title: input.title,
    message: input.message,
    createdAt: new Date().toISOString(),
    recipeId: input.recipeId ?? null,
    myRecipeId: input.myRecipeId ?? null,
  })
  writeNotificationState(userId, state)
}

export async function ensureWelcomeNotification(userId: string): Promise<void> {
  await addNotification(userId, {
    eventKey: 'welcome',
    kind: 'welcome',
    title: 'Welcome to Apptrition',
    message: "Thanks for signing up! We're glad you're here.",
  })
}

export async function dismissNotification(userId: string, notificationId: string): Promise<Notification[]> {
  const state = readNotificationState(userId)
  if (!state.dismissedIds.includes(notificationId)) state.dismissedIds.push(notificationId)
  writeNotificationState(userId, state)
  return getNotifications(userId)
}

export async function clearNotifications(userId: string): Promise<Notification[]> {
  const state = readNotificationState(userId)
  const dismissedIds = new Set(state.dismissedIds)
  for (const notification of state.notifications) dismissedIds.add(notification.id)
  state.dismissedIds = [...dismissedIds]
  writeNotificationState(userId, state)
  return []
}

export async function syncDueNotifications(userId: string): Promise<void> {
  const client = requireSupabase()
  const today = localDateString()
  const [plannedResult, unratedResult] = await Promise.all([
    client
      .from('my_recipes')
      .select('id, recipe_id, status, date_to_try, recipe(Name)')
      .eq('status', 'plan to try')
      .not('date_to_try', 'is', null)
      .lte('date_to_try', today),
    client
      .from('my_recipes')
      .select('id, recipe_id, recipe(Name)')
      .eq('status', 'tried')
      .is('rating', null),
  ])

  if (plannedResult.error) throw formatSupabaseError(plannedResult.error, 'Planned recipe reminders could not be checked.')
  if (unratedResult.error) throw formatSupabaseError(unratedResult.error, 'Unrated recipes could not be checked.')

  const dueRecipes = (plannedResult.data ?? []) as unknown as PlannedRecipe[]
  const unratedRecipes = (unratedResult.data ?? []) as unknown as UnratedRecipe[]
  const byPlannedDate = new Map<string, PlannedRecipe[]>()

  for (const recipe of unratedRecipes) {
    const name = recipe.recipe?.Name ?? 'your recipe'
    await addNotification(userId, {
      eventKey: `recipe-rating:${recipe.id}`,
      kind: 'recipe_followup',
      title: `Rate ${name}`,
      message: `You marked ${name} as tried. Share whether you liked it or not below.`,
      recipeId: recipe.recipe_id,
      myRecipeId: recipe.id,
    })
  }

  for (const recipe of dueRecipes) {
    if (!recipe.date_to_try) continue
    const name = recipe.recipe?.Name ?? 'your planned recipe'
    const isToday = recipe.date_to_try === today
    await addNotification(userId, {
      eventKey: `recipe-followup:${recipe.id}:${recipe.date_to_try}`,
      kind: 'recipe_followup',
      title: isToday ? `Time to try ${name}` : `Follow up on ${name}`,
      message: `You planned to try ${name} on ${recipe.date_to_try}. Have you tried it? If so, mark it as tried and rate it below.`,
      recipeId: recipe.recipe_id,
      myRecipeId: recipe.id,
    })

    byPlannedDate.set(recipe.date_to_try, [...(byPlannedDate.get(recipe.date_to_try) ?? []), recipe])
  }

  if (dueRecipes.length === 0) return
  const shoppingItems = getShoppingList(userId)
  const uncheckedItems = shoppingItems.filter(item => !item.checked)
  if (uncheckedItems.length === 0) return

  const itemNames = uncheckedItems.slice(0, 8).map(item => item.name)
  const remainingCount = uncheckedItems.length - itemNames.length
  const itemSummary = `${itemNames.join(', ')}${remainingCount > 0 ? `, and ${remainingCount} more` : ''}`

  for (const [plannedDate, recipes] of byPlannedDate) {
    const recipeNames = recipes.map(recipe => recipe.recipe?.Name).filter((name): name is string => Boolean(name))
    const recipeSummary = recipeNames.length > 0 ? recipeNames.join(', ') : 'your planned meal'
    await addNotification(userId, {
      eventKey: `shopping-reminder:${plannedDate}`,
      kind: 'shopping_reminder',
      title: 'Check your shopping list',
      message: `You have unchecked items (${itemSummary}) for ${recipeSummary}, planned for ${plannedDate}.`,
    })
  }
}
