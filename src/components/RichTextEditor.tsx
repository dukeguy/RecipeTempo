import { useRef } from "react";
import { Bold, Italic, Underline, List, ListOrdered } from "lucide-react";
import { sanitizeHtml, toDisplayHtml } from "../lib/sanitizeHtml";
import styles from "./RichTextEditor.module.css";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

const TOOLBAR_BUTTONS: { command: string; label: string; icon: typeof Bold }[] = [
  { command: "bold", label: "Bold", icon: Bold },
  { command: "italic", label: "Italic", icon: Italic },
  { command: "underline", label: "Underline", icon: Underline },
  { command: "insertUnorderedList", label: "Bulleted list", icon: List },
  { command: "insertOrderedList", label: "Numbered list", icon: ListOrdered },
];

// A small, dependency-free WYSIWYG editor for step instructions: a
// contentEditable div plus a toolbar driven by the browser's own
// execCommand. It's deliberately uncontrolled after the first render - the
// contentEditable DOM is the source of truth while typing, and every
// change is sanitized and reported upward via onChange for storage, so
// re-rendering from the `value` prop never happens mid-edit (which would
// otherwise reset the cursor on every keystroke).
export function RichTextEditor({ value, onChange, placeholder }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const didInit = useRef(false);

  const emitChange = () => {
    const html = editorRef.current?.innerHTML ?? "";
    onChange(sanitizeHtml(html));
  };

  const runCommand = (command: string) => {
    editorRef.current?.focus();
    document.execCommand(command);
    emitChange();
  };

  return (
    <div className={styles.wrapper} onPointerDown={(event) => event.stopPropagation()}>
      <div className={styles.toolbar}>
        {TOOLBAR_BUTTONS.map(({ command, label, icon: Icon }) => (
          <button
            key={command}
            type="button"
            className={styles.toolbarButton}
            aria-label={label}
            title={label}
            // Keep focus/selection in the editable area when the toolbar
            // is clicked - without this, execCommand has nothing to apply
            // to, since the browser moves focus to the button first.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => runCommand(command)}
          >
            <Icon size={13} />
          </button>
        ))}
      </div>
      <div
        ref={(el) => {
          editorRef.current = el;
          if (el && !didInit.current) {
            el.innerHTML = toDisplayHtml(value);
            didInit.current = true;
          }
        }}
        className={styles.editable}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emitChange}
        onPaste={(event) => {
          // Paste as plain text only - otherwise formatting, styles and
          // classes from whatever was copied (a web page, a Word doc)
          // would slip straight through onto the page.
          event.preventDefault();
          const text = event.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, text);
          emitChange();
        }}
      />
    </div>
  );
}
