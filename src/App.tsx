import { Routes, Route } from "react-router-dom";
import { useRecipeStore } from "./lib/useRecipeStore";
import { SplashPage } from "./pages/SplashPage";
import { RecipesHomePage } from "./pages/RecipesHomePage";
import { RecipeOverviewPage } from "./pages/RecipeOverviewPage";
import { RecipeLivePage } from "./pages/RecipeLivePage";
import { FaqPage } from "./pages/FaqPage";
// TEMPORARY - see DevResetButton.tsx for what to remove before going live.
import { DevResetButton } from "./components/DevResetButton";

export default function App() {
  const store = useRecipeStore();

  if (!store.isHydrated) {
    return null;
  }

  return (
    <>
      <Routes>
        <Route path="/" element={<SplashPage />} />
        <Route path="/recipes" element={<RecipesHomePage store={store} />} />
        <Route path="/recipes/:recipeId" element={<RecipeOverviewPage store={store} />} />
        <Route path="/recipes/:recipeId/live" element={<RecipeLivePage store={store} />} />
        <Route path="/faq" element={<FaqPage />} />
      </Routes>
      <DevResetButton />
    </>
  );
}
