import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from '../lib/supabase.ts';
import './My_Recipes.css';

type Recipe = {
    id: number;                       
    created_at?: string;                
    Name: string | null;
    Link: string | null;
    'Diet type': string[] | null;
    'Meal Type': string | null;
    Symbols: number[] | null;
    'Kitchen Appliances': string[] | null;
    Cuisine: string | null;
    Nutrition: number[] | null;       
    Ingredients: string[] | null;
    Time: number | null;
}; 

type UserRecipe = {
    recipe_id: number;
    status: string;
    date_to_try: string | null;
};

const CATEGORIES = [
  { slug: 'want-to-try', label: 'Want to try' },
  { slug: 'plan-to-try', label: 'Plan to try' },
  { slug: 'tried', label: 'Tried' },
];

function My_Recipes() {
  const { category } = useParams<{ category: string }>();
  const navigate = useNavigate();


  const [newCategory, setNewCategory] = useState<string | null>(null);
  const selectedCategory = newCategory ?? category;
  
  const updateParams = (newCategory: string) => {
    setNewCategory(newCategory);
    navigate(`/My-Recipes/${newCategory}`);
  };

  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [userRecipes, setUserRecipes] = useState<UserRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);


  useEffect(() => {
    async function fetchUserRecipes() {
        if (!supabase) {
            setError('Supabase is not configured.');
            setLoading(false);
            return;
        }
        const { data, error } = await supabase
            .from('my_recipes')
            .select('recipe_id, status, date_to_try');

        if (error) {
            setError(error.message);
        } else {
            setUserRecipes((data as UserRecipe[]) ?? []);
        }
        setLoading(false);
    }
    fetchUserRecipes();
    }, []);

    //all recipes
     useEffect(() => {
            async function fetchRecipes() {
                if (!supabase) {
                    setError('Supabase is not configured.');
                    setLoading(false);
                    return;
                }
                const { data, error } = await supabase
                    .from('recipe')
                    .select('id, Name, Link, "Diet type", "Meal Type", Cuisine, Ingredients, Time');
    
                if (error) {
                    setError(error.message);
                } else {
                    setRecipes((data as Recipe[]) ?? []);
                }
                setLoading(false);
            }
            fetchRecipes();
        }, []);

  const normalizeStatus = (str: string | null | undefined) => 
    str ? str.toLowerCase().replace(/-/g, ' ').trim() : '';

  const filteredUserRecipes = userRecipes.filter((ur) => {
    if (!selectedCategory) return true;
    return normalizeStatus(ur.status) === normalizeStatus(selectedCategory);
  });
  const userRecipeById = new Map(userRecipes.map((ur) => [ur.recipe_id, ur]));

  const displayedRecipes = recipes.filter((recipe) =>
    filteredUserRecipes.some((ur) => ur.recipe_id === recipe.id)
  );

  return (
    <main className="mr-page">
       <div >
        <button type="button" className="mr-button" onClick={() => navigate('/Dashboard')}>Back to dashboard</button>
      </div>
      <h1>My recipes</h1>
      
      <p className="mr-intro">Recipes you've saved, sorted by where you are with them.</p>

      <div className="mr-tabs" role="group" aria-label="Recipe categories">
        {CATEGORIES.map(({ slug, label }) => (
          <button
            key={slug}
            type="button"
            className="mr-tab"
            aria-pressed={normalizeStatus(selectedCategory) === normalizeStatus(slug)}
            onClick={() => updateParams(slug)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && <p className="mr-message" role="status">Loading...</p>}
      {error && <p className="mr-message mr-error" role="alert">Error: {error}</p>}
      {!loading && !error && (
        <div>
          {displayedRecipes.map((recipe) => {
            const saved = userRecipeById.get(recipe.id);
            return (
              <section className="mr-card" key={recipe.id}>
                <h2>{recipe.Name}</h2>
                <p className="mr-meta">Cuisine: {recipe.Cuisine}</p>
                <p className="mr-meta">Time: {recipe.Time} minutes</p>
                {saved?.status === 'plan to try' && (
                  <p className="mr-meta">
                    Planned for: {saved.date_to_try ?? 'No date set'}
                  </p>
                )}
                {recipe.Link && (
                  <a className="mr-link" href={recipe.Link} target="_blank" rel="noopener noreferrer">
                    View recipe
                  </a>
                )}
              </section>
            );
          })}
          {displayedRecipes.length === 0 && (
            <p className="mr-message">No recipes found for this category.</p>
          )}
        </div>
      )}
    </main>
  );
}

export default My_Recipes