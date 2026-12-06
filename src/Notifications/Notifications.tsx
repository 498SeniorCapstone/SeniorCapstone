import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from "react-router-dom";
import { getCurrentAuthUser } from '../signin/authService'
import { supabase } from '../lib/supabase'
import {
  clearNotifications as clearStoredNotifications,
  dismissNotification as dismissStoredNotification,
  ensureWelcomeNotification,
  getNotifications,
  syncDueNotifications,
} from './notificationStore'
import type { Notification } from './notificationStore'
import './Notifications.css'

function Notifications() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState('')
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [error, setError] = useState('')
  const [workingNotificationId, setWorkingNotificationId] = useState('')

  const loadNotifications = useCallback(async () => {
    try {
      const user = await getCurrentAuthUser()
      if (!user) throw new Error('Sign in to view your notifications.')
      setUserId(user.id)
      await ensureWelcomeNotification(user.id)
      let syncError = ''
      try {
        await syncDueNotifications(user.id)
      } catch (reason) {
        syncError = reason instanceof Error ? reason.message : 'Scheduled reminders could not be synchronized.'
      }
      setNotifications(await getNotifications(user.id))
      setError(syncError)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Notifications could not be loaded.')
    }
  }, [])

  useEffect(() => {
    void loadNotifications()
  }, [loadNotifications])

  const dismissNotification = async (notificationId: string) => {
    try {
      setNotifications(await dismissStoredNotification(userId, notificationId))
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The notification could not be dismissed.')
    }
  }

  const clearNotifications = async () => {
    try {
      setNotifications(await clearStoredNotifications(userId))
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Notifications could not be cleared.')
    }
  }

  const rateRecipe = async (notification: Notification, rating: boolean) => {
    if (!supabase || notification.myRecipeId === null) {
      setError('This recipe reminder is missing its saved recipe. Refresh and try again.')
      return
    }

    setWorkingNotificationId(notification.id)
    setError('')
    try {
      const { data, error: updateError } = await supabase
        .from('my_recipes')
        .update({ status: 'tried', rating })
        .eq('id', notification.myRecipeId)
        .select('id')
        .maybeSingle()

      if (updateError) throw updateError
      if (!data) throw new Error('The saved recipe could not be updated.')

      setNotifications(await dismissStoredNotification(userId, notification.id))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The recipe rating could not be saved.')
    } finally {
      setWorkingNotificationId('')
    }
  }

  return (
    <main className="notifications-page">
      <header className="notifications-header">
        <a className="notifications-brand" href="#/">Apptrition</a>
        <button type="button" onClick={() => navigate('/Dashboard')}>Back to Dashboard</button>
      </header>
      <section className="notifications-content" aria-labelledby="notifications-title">
        <div className="notifications-heading">
          <div>
            <p className="notifications-eyebrow">Stay up to date</p>
            <h1 id="notifications-title">Notifications</h1>
          </div>
          {notifications.length > 0 && (
            <button type="button" className="notifications-clear" onClick={() => void clearNotifications()}>
              Clear all
            </button>
          )}
        </div>
        {error && <p className="notifications-error" role="alert">{error}</p>}
        {notifications.length === 0 ? (
          <p className="notifications-empty">You’re all caught up. No notifications yet.</p>
        ) : (
          <ul className="notification-list">
            {notifications.map(notification => (
              <li className="notification-card" key={notification.id}>
                <div className="notification-copy">
                  <h2>{notification.title}</h2>
                  <p>{notification.message}</p>
                  <time dateTime={notification.createdAt}>
                    {new Date(notification.createdAt).toLocaleString()}
                  </time>
                  {notification.kind === 'recipe_followup' && (
                    <div className="notification-actions">
                      <button
                        type="button"
                        disabled={workingNotificationId === notification.id}
                        onClick={() => void rateRecipe(notification, true)}
                      >
                        Tried it — liked it
                      </button>
                      <button
                        type="button"
                        disabled={workingNotificationId === notification.id}
                        onClick={() => void rateRecipe(notification, false)}
                      >
                        Tried it — not for me
                      </button>
                    </div>
                  )}
                  {notification.kind === 'shopping_reminder' && (
                    <button type="button" className="notification-open-link" onClick={() => navigate('/Shopping-List')}>
                      Open shopping list
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Dismiss ${notification.title}`}
                  onClick={() => void dismissNotification(notification.id)}
                >
                  Dismiss
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

export default Notifications
