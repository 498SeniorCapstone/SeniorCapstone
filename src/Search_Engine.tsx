import { useState, useEffect, useMemo } from 'react';
import { Search, X, } from 'lucide-react';
import {supabase} from './lib/supabase';
import { useNavigate } from "react-router-dom";
import './Search_Engine.css';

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

function Search_Engine() {
    const navigate = useNavigate();

    const [recipes, setRecipes] = useState<Recipe[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');

    const [dateToTry, setDateToTry] = useState<string>('');

    // Fetch recipes from Supabase once, when the component mounts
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

    // Debounce the search input
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const searchResults = useMemo(() => {
        const term = debouncedSearchTerm.trim().toLowerCase();
        if (!term) return [];
        return recipes.filter(item =>
            item.Name?.toLowerCase().includes(term) ||
            item.Cuisine?.toLowerCase().includes(term) ||
            item.Ingredients?.some(ing => ing.toLowerCase().includes(term)) || 
            item['Diet type']?.some(diet => diet.toLowerCase().includes(term)) ||
            item['Meal Type']?.toLowerCase().includes(term)
        );
    }, [recipes, debouncedSearchTerm]);


    //saving recipes
    const status_options = ['want to try', 'plan to try', 'tried'];
    type Status = typeof status_options[number];

    const [recipeToSave, setRecipeToSave] = useState<Recipe |null>(null);
    const [status, setStatus] = useState<Status>('want to try');
    const [saving, setSaving] = useState<boolean>(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const openSaveModal = (recipe: Recipe) => {
        setRecipeToSave(recipe);
        setStatus('want to try');
        setDateToTry('');
        setSaveError(null);
    }

    const closeSaveModal = () => setRecipeToSave(null);

    const handleSaveRecipe = async () => {
        if (!supabase || !recipeToSave) return;

        setSaving(true);
        setSaveError(null);

        const { error } = await supabase.rpc('save_recipe', {
            p_recipe_id: recipeToSave.id,
            p_status: status,
            p_date_to_try: status === 'plan to try' && dateToTry ? dateToTry : null,
        });

        setSaving(false);
        if (error) {
            setSaveError(error.message);
        }
        else{
            closeSaveModal()
        }
    }

return (
        <div>
            <div className="search-header-container">
                <button className="back-button" onClick={() => navigate('/Dashboard')}>Back to Dashboard</button>
                <h1 className="search-title">Search Apptrition's Recipes</h1>
            </div>
            <div className="search-bar-container">
                <Search className="search-icon" />
                <input
                    type="text"
                    placeholder="Search for recipes..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                    <button className="clear-button" onClick={() => setSearchTerm('')}>
                        <X size={16} />
                    </button>
                )}
            </div>
            <div className="sr-list">
                {loading ? (
                    <p className="sr-message" role="status">Loading recipes...</p>
                ) : error ? (
                    <p className="sr-message sr-error" role="alert">Error: {error}</p>
                ) : searchResults.length > 0 ? (
                    searchResults.map((item) => (
                        <section key={item.id} className="sr-card">
                            <div className="sr-card-body">
                                <h2 className="sr-title">{item.Name}</h2>
                                <p className="sr-meta">
                                    {[item.Cuisine, item['Meal Type'], item.Time ? `${item.Time} min` : null]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                                {item.Link && (
                                    <a className="sr-link" href={item.Link} target="_blank" rel="noreferrer">
                                        View recipe
                                    </a>
                                )}
                            </div>
                            <button className="sr-button" onClick={() => openSaveModal(item)}>Save</button>
                        </section>
                    ))
                ) : (
                    <p className="sr-message">Recipes will appear here.</p>
                )}
            </div>
            {recipeToSave && (
                <div className="sr-overlay" onClick={closeSaveModal}>
                    <div className="sr-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
                        <h3>Save "{recipeToSave.Name}"</h3>

                        <label htmlFor="status-select">Status</label>
                        <select
                            id="status-select"
                            value={status}
                            onChange={(e) => setStatus(e.target.value as Status)}
                        >
                            {status_options.map((s) => (
                                <option key={s} value={s}>{s}</option>
                            ))}
                        </select>
                        {status === 'plan to try' && (
                            <>
                                <label htmlFor="date-to-try">Date to try</label>
                                <input
                                    id="date-to-try"
                                    type="date"
                                    value={dateToTry}
                                    onChange={(e) => setDateToTry(e.target.value)}
                                />
                            </>
                        )}

                        {saveError && <p className="sr-message sr-error" role="alert">{saveError}</p>}

                        <div className="sr-modal-actions">
                            <button className="sr-button sr-secondary" onClick={closeSaveModal} disabled={saving}>Cancel</button>
                            <button className="sr-button" onClick={handleSaveRecipe} disabled={saving}>
                                {saving ? 'Saving...' : 'Save'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Search_Engine;