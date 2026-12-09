import { Link } from "react-router-dom";
import { Star, Clock, Carrot } from "lucide-react";
import type { Recipe } from "../lib/recipeTypes";
import { recipeTotalMinutes, formatMinutes, effectiveLaneCount } from "../lib/recipeTypes";
import styles from "./RecipeCard.module.css";

interface RecipeCardProps {
  recipe: Recipe;
  onToggleFavourite: (id: string) => void;
}

export function RecipeCard({ recipe, onToggleFavourite }: RecipeCardProps) {
  const totalMinutes = recipeTotalMinutes(recipe);
  const laneCount = effectiveLaneCount(recipe);

  return (
    <Link to={`/recipes/${recipe.id}`} className={styles.card}>
      <div className={styles.header}>
        <h3 className={styles.title}>{recipe.title || "Untitled recipe"}</h3>
        <button
          type="button"
          className={[styles.favouriteButton, recipe.isFavourite ? styles.favouriteActive : ""].join(" ")}
          onClick={(event) => {
            event.preventDefault();
            onToggleFavourite(recipe.id);
          }}
          aria-label={recipe.isFavourite ? "Remove from favourites" : "Add to favourites"}
        >
          <Star size={16} fill={recipe.isFavourite ? "currentColor" : "none"} />
        </button>
      </div>
      <div className={styles.meta}>
        <span className={styles.metaItem}>
          <Clock size={13} />
          {formatMinutes(totalMinutes)}
        </span>
        <span className={styles.metaItem}>
          <Carrot size={13} />
          {recipe.ingredients.length} ingredient{recipe.ingredients.length === 1 ? "" : "s"}
        </span>
      </div>
      <div className={styles.laneStrip}>
        {Array.from({ length: laneCount }, (_, lane) => (
          <div key={lane} className={styles.laneStripLane}>
            {recipe.steps
              .filter((step) => step.lane === lane)
              .map((step) => (
                <span
                  key={step.id}
                  className={styles.laneStripBlock}
                  style={{ flexGrow: Math.max(step.durationMinutes, 1) }}
                />
              ))}
          </div>
        ))}
      </div>
    </Link>
  );
}
