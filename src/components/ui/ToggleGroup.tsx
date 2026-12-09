import * as ToggleGroupPrimitive from "@radix-ui/react-toggle-group";
import type { ReactNode } from "react";
import styles from "./ToggleGroup.module.css";

export function ToggleGroup({
  type = "single",
  value,
  onValueChange,
  children,
}: {
  type?: "single";
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <ToggleGroupPrimitive.Root
      type="single"
      className={styles.group}
      value={value}
      onValueChange={(next) => {
        if (next) onValueChange(next);
      }}
    >
      {children}
    </ToggleGroupPrimitive.Root>
  );
}

export function ToggleGroupItem({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  return (
    <ToggleGroupPrimitive.Item value={value} className={styles.item}>
      {children}
    </ToggleGroupPrimitive.Item>
  );
}
