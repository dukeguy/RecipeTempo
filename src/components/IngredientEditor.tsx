import { Plus, Trash2 } from "lucide-react";
import type { Ingredient } from "../lib/recipeTypes";
import { generateLocalId } from "../lib/recipeTypes";
import { Input } from "./ui/Input";
import { Button } from "./ui/Button";
import styles from "./IngredientEditor.module.css";

interface IngredientEditorProps {
  ingredients: Ingredient[];
  editable: boolean;
  onChange: (ingredients: Ingredient[]) => void;
}

export function IngredientEditor({
  ingredients,
  editable,
  onChange,
}: IngredientEditorProps) {
  const updateRow = (id: string, patch: Partial<Ingredient>) => {
    onChange(
      ingredients.map((ingredient) =>
        ingredient.id === id ? { ...ingredient, ...patch } : ingredient
      )
    );
  };

  const removeRow = (id: string) => {
    onChange(ingredients.filter((ingredient) => ingredient.id !== id));
  };

  const addRow = () => {
    onChange([
      ...ingredients,
      { id: generateLocalId("ingredient"), name: "", quantity: "", unit: "" },
    ]);
  };

  if (!editable && ingredients.length === 0) {
    return <p className={styles.empty}>No ingredients listed yet.</p>;
  }

  return (
    <div className={styles.list}>
      {!editable
        ? ingredients.map((ingredient) => (
            <div key={ingredient.id} className={styles.readRow}>
              <span className={styles.readQuantity}>
                {ingredient.quantity} {ingredient.unit}
              </span>
              <span className={styles.readName}>{ingredient.name}</span>
            </div>
          ))
        : ingredients.map((ingredient) => (
            <div key={ingredient.id} className={styles.row}>
              <Input
                placeholder="Ingredient"
                value={ingredient.name}
                onChange={(e) => updateRow(ingredient.id, { name: e.target.value })}
              />
              <Input
                placeholder="Qty"
                value={ingredient.quantity}
                onChange={(e) => updateRow(ingredient.id, { quantity: e.target.value })}
              />
              <Input
                placeholder="Unit"
                value={ingredient.unit}
                onChange={(e) => updateRow(ingredient.id, { unit: e.target.value })}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove ingredient"
                onClick={() => removeRow(ingredient.id)}
              >
                <Trash2 size={14} />
              </Button>
            </div>
          ))}
      {editable && (
        <Button type="button" variant="outline" size="sm" onClick={addRow}>
          <Plus size={14} />
          Add ingredient
        </Button>
      )}
    </div>
  );
}
