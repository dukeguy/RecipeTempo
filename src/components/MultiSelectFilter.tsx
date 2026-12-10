import { ChevronDown, X } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "./ui/Popover";
import { Button } from "./ui/Button";
import styles from "./MultiSelectFilter.module.css";

interface Option {
  value: string;
  label: string;
}

interface MultiSelectFilterProps {
  label: string;
  options: Option[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

// A dropdown of checkboxes - lets a filter (difficulty, meal type, cuisine,
// free-from) match on any number of selected values at once (OR within the
// filter), instead of only one at a time like a plain <select>.
export function MultiSelectFilter({ label, options, selected, onChange }: MultiSelectFilterProps) {
  const toggle = (value: string) => {
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={selected.length > 0 ? styles.activeTrigger : undefined}
        >
          {label}
          {selected.length > 0 && <span className={styles.count}>{selected.length}</span>}
          <ChevronDown size={14} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className={styles.content}>
        <div className={styles.header}>
          <span className={styles.headerLabel}>{label}</span>
          {selected.length > 0 && (
            <button type="button" className={styles.clearButton} onClick={() => onChange([])}>
              <X size={12} />
              Clear
            </button>
          )}
        </div>
        <div className={styles.optionList}>
          {options.map((option) => (
            <label key={option.value} className={styles.option}>
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                onChange={() => toggle(option.value)}
              />
              {option.label}
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
