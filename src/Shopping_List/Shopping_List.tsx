import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProgrammaticShoppingListProvider } from './ProgrammaticShoppingList';
import { useProgrammaticShoppingList } from './useProgrammaticShoppingList';
import { ShoppingList } from './ShoppingList';
import { TemporaryProgrammaticShoppingListDemo } from './TemporaryProgrammaticShoppingListDemo';
import type { ShoppingListItem } from './types';
import { getCurrentAuthUser } from '../signin/authService';
import { getShoppingList, saveShoppingList } from './shoppingListStore';
import './Shopping_List.css';

function ShoppingListContent() {
  const navigate = useNavigate();
  const { items: mealPlanItems, api: mealPlanApi } = useProgrammaticShoppingList();
  const [userId, setUserId] = useState('');
  const [manualItems, setManualItems] = useState<ShoppingListItem[]>([]);
  const [feedback, setFeedback] = useState('');
  const isDuplicate = (name: string, ignoreId?: string) => manualItems.some((item) => item.id !== ignoreId && item.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase());

  useEffect(() => {
    let active = true;
    void (async () => {
      const user = await getCurrentAuthUser();
      if (!user) throw new Error('Sign in to view your shopping list.');
      const items = getShoppingList(user.id);
      if (active) {
        setUserId(user.id);
        setManualItems(items);
      }
    })().catch((error: unknown) => {
      if (active) setFeedback(error instanceof Error ? error.message : 'The shopping list could not be loaded.');
    });
    return () => { active = false; };
  }, []);

  const commitManualItems = (items: ShoppingListItem[]) => {
    if (!userId) {
      setFeedback('Your shopping list is still loading. Try again in a moment.');
      return;
    }
    try {
      saveShoppingList(userId, items);
      setManualItems(items);
      setFeedback('');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'The shopping list could not be saved.');
    }
  };

  const addManualItem = (rawName: string) => {
    const name = rawName.trim();
    if (!name) return setFeedback('Enter an ingredient before adding it.');
    if (isDuplicate(name)) return setFeedback(`“${name}” is already on your shopping list.`);
    commitManualItems([...manualItems, { id: crypto.randomUUID(), name, checked: false }]);
  };
  const updateManualItem = (id: string, changes: Partial<ShoppingListItem>) => {
    if (changes.name !== undefined) {
      const name = changes.name.trim();
      if (!name) return setFeedback('Ingredient names cannot be blank.');
      if (isDuplicate(name, id)) return setFeedback(`“${name}” is already on your shopping list.`);
      commitManualItems(manualItems.map((item) => item.id === id ? { ...item, name } : item));
      return;
    }
    commitManualItems(manualItems.map((item) => item.id === id ? { ...item, ...changes } : item));
  };
  const removeManualItem = (id: string) => commitManualItems(manualItems.filter((item) => item.id !== id));
  const updateMealPlanItem = (id: string, checked: boolean) => {
    try { mealPlanApi.change(id, { checked }); }
    catch (error) { setFeedback(error instanceof Error ? error.message : 'Unable to update the meal plan item.'); }
  };

  return <main className="shopping-list-feature">
    <div className="shopping-list-topbar"><div><h1>Shopping list</h1></div><button type="button" className="shopping-list-back" onClick={() => navigate('/Dashboard')}>Back to Dashboard</button></div>
    <div className="shopping-list-grid">
      <ShoppingList title="My shopping list" description="Add the ingredients you want to remember." items={manualItems} editable feedback={feedback} onAdd={addManualItem} onToggle={(id, checked) => updateManualItem(id, { checked })} onChange={(id, name) => updateManualItem(id, { name })} onRemove={removeManualItem} />
      <ShoppingList title="Meal plan shopping list" description="Ingredients from future meal-plan features will appear here." items={mealPlanItems} onToggle={updateMealPlanItem} />
    </div>
  </main>;
}

function Shopping_List() {
  return <ProgrammaticShoppingListProvider><TemporaryProgrammaticShoppingListDemo /><ShoppingListContent /></ProgrammaticShoppingListProvider>;
}

export default Shopping_List
