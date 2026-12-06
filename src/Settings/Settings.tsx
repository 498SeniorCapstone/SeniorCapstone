import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { initialAnswers, type MealPreferences } from '../questionarre/types'
import './Settings.css'

const GOALS = ['Quick and easy', 'High protein', 'Healthy comfort food', 'Family favorites', 'Low calorie', 'Gut friendly', 'Take out']
const DIETARY_NEEDS = ['None', 'Vegetarian', 'Vegan', 'Pescatarian', 'Gluten free', 'Dairy free', 'Nut free']
const EQUIPMENT = ['Hob/stovetop', 'Oven', 'Microwave', 'Air fryer', 'Slow cooker', 'Pressure cooker', 'Blender']

type SettingsProfile = {
  id: number
  username: string | null
  age: number | null
  current_weight: number | null
  height: number | null
  preferred_weight_unit: string | null
  dietary_restrictions: string[] | null
  disliked_ingredients: string[] | null
  kitchen_appliances: string[] | null
  primary_goal: string | null
  secondary_goal: string | null
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return fallback
}

function profileAnswers(profile: SettingsProfile): MealPreferences {
  const appliances = profile.kitchen_appliances ?? []
  const goals = [profile.primary_goal, ...(profile.secondary_goal?.split(', ') ?? [])]
    .filter((goal): goal is string => Boolean(goal))

  return {
    ...initialAnswers,
    age: profile.age == null ? '' : String(profile.age),
    weight: profile.current_weight == null ? '' : String(profile.current_weight),
    weightUnit: profile.preferred_weight_unit === 'lb' || profile.preferred_weight_unit === 'pounds' ? 'lb' : 'kg',
    height: profile.height == null ? '' : String(profile.height),
    heightUnit: 'cm',
    goals,
    dietaryNeeds: profile.dietary_restrictions ?? [],
    foodsToSkip: profile.disliked_ingredients ?? [],
    equipment: appliances.filter(item => EQUIPMENT.includes(item)),
    otherEquipment: appliances.filter(item => !EQUIPMENT.includes(item) && item !== 'Other').join(', '),
  }
}

function listFromText(value: string) {
  return value.split(/[,\n]/).map(item => item.trim()).filter(Boolean)
}

function Settings() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [answers, setAnswers] = useState<MealPreferences>(initialAnswers)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true

    async function load() {
      if (!supabase) {
        setError('Supabase is not configured.')
        setLoading(false)
        return
      }

      try {
        const { data: authData, error: authError } = await supabase.auth.getUser()
        if (authError) throw authError
        if (!authData.user) throw new Error('Sign in to view your settings.')

        const profileResult = await supabase.from('users')
          .select('id, username, age, current_weight, height, preferred_weight_unit, dietary_restrictions, disliked_ingredients, kitchen_appliances, primary_goal, secondary_goal')
          .eq('auth_user_id', authData.user.id)
          .maybeSingle()

        if (profileResult.error) throw profileResult.error
        if (!profileResult.data) throw new Error('Your profile could not be found.')

        const profile = profileResult.data as SettingsProfile

        if (active) {
          setUsername(profile.username ?? '')
          setAnswers(profileAnswers(profile))
        }
      } catch (reason) {
        if (active) setError(getErrorMessage(reason, 'Could not load your settings.'))
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()
    return () => { active = false }
  }, [])

  const update = <K extends keyof MealPreferences>(key: K, value: MealPreferences[K]) => {
    setAnswers(current => ({ ...current, [key]: value }))
    setError('')
    setNotice('')
  }

  const toggle = (key: 'goals' | 'dietaryNeeds' | 'equipment', value: string) => {
    const current = answers[key]
    let next = current.includes(value) ? current.filter(item => item !== value) : [...current, value]

    if (key === 'dietaryNeeds') {
      if (value === 'None') next = next.includes('None') ? ['None'] : []
      else if (next.includes(value)) next = next.filter(item => item !== 'None')
    }
    update(key, next)
  }

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase || saving) return
    setError('')
    setNotice('')

    const displayName = username.trim()
    if (!displayName) {
      setError('Username cannot be empty.')
      return
    }
    for (const [label, value] of [['Age', answers.age], ['Weight', answers.weight], ['Height', answers.height]] as const) {
      if (value && (!Number.isFinite(Number(value)) || Number(value) < (label === 'Age' ? 1 : 0))) {
        setError(`Enter a valid ${label.toLowerCase()}, or leave it blank.`)
        return
      }
    }

    setSaving(true)
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError) throw authError
      if (!authData.user) throw new Error('Your session expired. Sign in again to save your settings.')

      const goals = answers.goals.map(goal => goal.trim()).filter(Boolean)
      const appliances = [...answers.equipment, ...listFromText(answers.otherEquipment)]
      const normalizedUsername = displayName.toLowerCase()
      const { data: profile, error: profileError } = await supabase
        .from('users')
        .update({
          username: normalizedUsername,
          display_name: displayName,
          age: answers.age ? Number(answers.age) : null,
          current_weight: answers.weight ? Number(answers.weight) : null,
          height: answers.height ? Number(answers.height) : null,
          preferred_weight_unit: answers.weightUnit,
          dietary_restrictions: answers.dietaryNeeds,
          disliked_ingredients: answers.foodsToSkip,
          kitchen_appliances: appliances,
          primary_goal: goals[0] ?? null,
          secondary_goal: goals.slice(1).join(', ') || null,
        })
        .eq('auth_user_id', authData.user.id)
        .select('id')
        .maybeSingle()
      if (profileError) {
        if (profileError.code === '23505') throw new Error('That username is already taken.')
        throw profileError
      }
      if (!profile) throw new Error('Your profile was not updated. Refresh and try again.')

      const { error: metadataError } = await supabase.auth.updateUser({
        data: { username: normalizedUsername, display_name: displayName },
      })
      if (metadataError) throw metadataError
      setUsername(normalizedUsername)
      setNotice('Your settings have been saved.')
    } catch (reason) {
      setError(getErrorMessage(reason, 'Could not save your settings.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <main className="settings-page"><p role="status">Loading your settings…</p></main>

  return (
    <main className="settings-page">
      <h1>Settings</h1>
      <p>Update the profile and meal preferences saved to your account. Height is stored in centimeters.</p>

      {error && <p className="settings-message settings-error" role="alert">{error}</p>}
      {notice && <p className="settings-message settings-notice" role="status">{notice}</p>}

      <form onSubmit={event => void save(event)}>
        <section className="settings-section" aria-labelledby="about-you-heading">
          <h2 id="about-you-heading">About you</h2>
          <p className="section-description">Personal details you shared with us.</p>
          <div className="settings-fields">
            <label className="settings-field">Username
              <input value={username} onChange={event => { setUsername(event.target.value); setNotice('') }} autoComplete="username" />
            </label>
            <label className="settings-field">Age
              <input type="number" min="1" value={answers.age} onChange={event => update('age', event.target.value)} />
            </label>
            <label className="settings-field">Weight
              <span className="settings-unit-fields">
                <input type="number" min="0" step="any" value={answers.weight} onChange={event => update('weight', event.target.value)} />
                <select aria-label="Weight unit" value={answers.weightUnit} onChange={event => update('weightUnit', event.target.value as MealPreferences['weightUnit'])}>
                  <option value="kg">kg</option><option value="lb">lb</option>
                </select>
              </span>
            </label>
            <label className="settings-field">Height (cm)
              <input type="number" min="0" step="any" value={answers.height} onChange={event => update('height', event.target.value)} />
            </label>
          </div>
        </section>

        <section className="settings-section" aria-labelledby="goals-heading">
          <h2 id="goals-heading">Goals</h2>
          <p className="section-description">What kinds of meals would you like more often?</p>
          <OptionGroup options={GOALS} selected={answers.goals} onToggle={value => toggle('goals', value)} label="Meal goals" />
        </section>

        <section className="settings-section" aria-labelledby="dietary-heading">
          <h2 id="dietary-heading">Dietary needs</h2>
          <p className="section-description">Select dietary preferences or restrictions that should guide your meals.</p>
          <OptionGroup options={DIETARY_NEEDS} selected={answers.dietaryNeeds} onToggle={value => toggle('dietaryNeeds', value)} label="Dietary preferences" />
        </section>

        <section className="settings-section" aria-labelledby="skip-heading">
          <h2 id="skip-heading">Foods to skip</h2>
          <p className="section-description">List ingredients you prefer not to see, separated by commas or new lines.</p>
          <label className="settings-field" htmlFor="settings-foods">Foods and ingredients
            <textarea id="settings-foods" value={answers.foodsToSkip.join(', ')} onChange={event => update('foodsToSkip', listFromText(event.target.value))} placeholder="For example: mushrooms, olives" />
          </label>
        </section>

        <section className="settings-section" aria-labelledby="kitchen-heading">
          <h2 id="kitchen-heading">What's in your kitchen?</h2>
          <p className="section-description">Choose your equipment and add ingredients you already have.</p>
          <OptionGroup options={EQUIPMENT} selected={answers.equipment} onToggle={value => toggle('equipment', value)} label="Cooking equipment" />
          <label className="settings-field settings-spaced-field" htmlFor="settings-other-equipment">Other equipment
            <input id="settings-other-equipment" value={answers.otherEquipment} onChange={event => update('otherEquipment', event.target.value)} placeholder="For example: rice cooker" />
          </label>
        </section>

        <div className="settings-actions">
          <button type="button" className="settings-button settings-back" onClick={() => navigate('/Dashboard')}>Back to dashboard</button>
          <button type="submit" className="settings-button" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
        </div>
      </form>
    </main>
  )
}

function OptionGroup({ options, selected, onToggle, label }: {
  options: string[]
  selected: string[]
  onToggle: (value: string) => void
  label: string
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="settings-options">
        {options.map(option => (
          <label className="settings-option" key={option}>
            <input type="checkbox" checked={selected.includes(option)} onChange={() => onToggle(option)} />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default Settings
