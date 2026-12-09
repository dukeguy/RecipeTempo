import { forwardRef } from "react";
import type { TextareaHTMLAttributes } from "react";
import styles from "./Input.module.css";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className = "", ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={[styles.input, styles.textarea ?? "", className].join(" ")}
        style={{ height: "auto", minHeight: 72, padding: "8px 12px" }}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";
