import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./Dialog.module.css";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;

export function DialogContent({
  children,
  title,
  className = "",
}: {
  children: ReactNode;
  title?: string;
  className?: string;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={styles.overlay} />
      <DialogPrimitive.Content className={[styles.content, className].join(" ")}>
        {title ? (
          <DialogPrimitive.Title className={styles.title}>{title}</DialogPrimitive.Title>
        ) : (
          <DialogPrimitive.Title className={styles.srOnly}>Dialog</DialogPrimitive.Title>
        )}
        <DialogPrimitive.Close className={styles.close} aria-label="Close">
          <X size={16} />
        </DialogPrimitive.Close>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
