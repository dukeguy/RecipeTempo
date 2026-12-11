import { useRef, useState } from "react";
import type { MouseEvent, TouchEvent } from "react";
import { Link } from "react-router-dom";
import { Star, Clock, Carrot, Users, ChefHat, UtensilsCrossed, Globe, Leaf } from "lucide-react";
import type { Recipe } from "../lib/recipeTypes";
import { recipeTotalMinutes, formatMinutes, DIFFICULTY_OPTIONS, MEAL_TYPE_OPTIONS } from "../lib/recipeTypes";
import styles from "./RecipeCard.module.css";

const LONG_PRESS_MS = 450;

const DIFFICULTY_LABELS = Object.fromEntries(
  DIFFICULTY_OPTIONS.map((option) => [option.value, option.label])
);

const MEAL_TYPE_LABELS = Object.fromEntries(
  MEAL_TYPE_OPTIONS.map((option) => [option.value, option.label])
);

interface RecipeCardProps {
  recipe: Recipe;
  onToggleFavourite: (id: string) => void;
}

export function RecipeCard({ recipe, onToggleFavourite }: RecipeCardProps) {
  const totalMinutes = recipeTotalMinutes(recipe);
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef(false);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleCardTouchStart = (event: TouchEvent<HTMLAnchorElement>) => {
    if (!recipe.description) return;
    if ((event.target as HTMLElement).closest("button")) return;
    longPressFiredRef.current = false;
    clearLongPressTimer();
    longPressTimerRef.current = setTimeout(() => {
      longPressFiredRef.current = true;
      setIsDescriptionOpen(true);
    }, LONG_PRESS_MS);
  };

  const handleCardTouchEnd = (event: TouchEvent<HTMLAnchorElement>) => {
    clearLongPressTimer();
    if (longPressFiredRef.current) {
      // Long press already showed the description - swallow the tap so it doesn't also navigate.
      event.preventDefault();
      setIsDescriptionOpen(false);
    }
  };

  const handleCardTouchCancel = () => {
    clearLongPressTimer();
    setIsDescriptionOpen(false);
  };

  const handleCardClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (longPressFiredRef.current) {
      event.preventDefault();
      longPressFiredRef.current = false;
    }
  };

  return (
    <Link
      to={`/recipes/${recipe.id}`}
      className={styles.card}
      onTouchStart={handleCardTouchStart}
      onTouchEnd={handleCardTouchEnd}
      onTouchMove={handleCardTouchCancel}
      onTouchCancel={handleCardTouchCancel}
      onClick={handleCardClick}
    >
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
      {recipe.description && <p className={styles.description}>{recipe.description}</p>}
      {recipe.description && (
        <span
          className={[styles.descriptionPopover, isDescriptionOpen ? styles.descriptionPopoverOpen : ""].join(" ")}
          role="tooltip"
        >
          {recipe.description}
        </span>
      )}
      <div className={styles.meta}>
        <span className={styles.metaItem}>
          <Clock size={13} />
          {formatMinutes(totalMinutes)}
        </span>
        <span className={styles.metaItem}>
          <Carrot size={13} />
          {recipe.ingredients.length} ingredient{recipe.ingredients.length === 1 ? "" : "s"}
        </span>
        {recipe.servings && (
          <span className={styles.metaItem}>
            <Users size={13} />
            {recipe.servings} serving{recipe.servings === "1" ? "" : "s"}
          </span>
        )}
      </div>
      {(recipe.difficulty ||
        recipe.mealType ||
        recipe.cuisine ||
        recipe.isVegetarian ||
        recipe.isVegan) && (
        <div className={styles.badgeRow}>
          {recipe.difficulty && (
            <span className={styles.badge}>
              <ChefHat size={11} />
              {DIFFICULTY_LABELS[recipe.difficulty]}
            </span>
          )}
          {recipe.mealType && (
            <span className={styles.badge}>
              <UtensilsCrossed size={11} />
              {MEAL_TYPE_LABELS[recipe.mealType]}
            </span>
          )}
          {recipe.cuisine && (
            <span className={styles.badge}>
              <Globe size={11} />
              {recipe.cuisine}
            </span>
          )}
          {recipe.isVegan ? (
            <span className={styles.badge}>
              <Leaf size={11} />
              Vegan
            </span>
          ) : (
            recipe.isVegetarian && (
              <span className={styles.badge}>
                <Leaf size={11} />
                Vegetarian
              </span>
            )
          )}
        </div>
      )}
    </Link>
  );
}
