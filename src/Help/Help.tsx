import { useNavigate } from 'react-router-dom';
import './Help.css';

function Help() {
    const navigate = useNavigate();

    return (
        <main className="help-page">
            <button
                type="button"
                className="help-button"
                onClick={() => navigate('/Dashboard')}
            >
                Back to dashboard
            </button>

            <h1>Help</h1>

            <p className="help-intro">
                Find answers to common questions and learn how to use Apptrition.
            </p>

            <section className="help-card">
                <h2>Navigation</h2>
                <p>Update this section when site navigation is finalized.</p>
            </section>

            <section className="help-card">
                <h2>Frequently Asked Questions</h2>

                <div className="help-question">
                    <h3>What is Apptrition designed to help me do?</h3>
                    <p>
                        Our app is here to help you organize your meals,
                        discover new recipes, and simplify your cooking
                        experience. Our goal is to provide you with a meal
                        prep app specific to your goals, not just counting
                        calories. Here you can discover new recipes, plan
                        meals, make shopping lists, and keep everything
                        organized in one place.
                    </p>
                </div>

                <div className="help-question">
                    <h3>How can I find new recipes?</h3>
                    <p>
                        On the main welcome page, clicking on
                        "Discover Recipes!" will bring you to our search
                        page, where you can search for recipes based on
                        ingredients or name.
                    </p>
                </div>

                <div className="help-question">
                    <h3>How can I change my account preferences?</h3>
                    <p>
                        On the welcome page, you will see a button at
                        the top of the screen labeled "Profile." Clicking
                        that button will bring you to a page where you
                        can update your personal preferences.
                    </p>
                </div>
            </section>
        </main>
    );
}

export default Help;
