import React, { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';

/**
 * Basic anti copy-paste DETERRENT for quiz / exam answer fields.
 * It blocks pasted or dropped text and shows a warning. It is NOT complete
 * cheating or plagiarism prevention (a student can still retype text from
 * another window, use another device, etc.).
 * Used ONLY on the assessment-taking page.
 */
export const PASTE_WARNING = 'HOY, BAWAL YAN! Huwag mag-copy-paste ng sagot. Sagutan mo nang sarili mo!';

export const showPasteWarning = () =>
  toast.error(PASTE_WARNING, {
    id: 'anti-paste',            // same id => replaces itself instead of stacking
    duration: 6000,              // long enough to notice, then goes away on its own
    icon: '🚫',
    style: { background: '#fef2f2', color: '#991b1b', border: '2px solid #ef4444', fontWeight: 700, maxWidth: 440 },
  });

type Props<T> = { onPasteBlocked?: () => void } & T;

/** Attaches native listeners so Ctrl+V, context-menu paste, mobile paste and drag-drop text are all caught. */
const useBlockPaste = (ref: React.RefObject<HTMLTextAreaElement | HTMLInputElement>, onBlocked?: () => void) => {
  const cb = useRef(onBlocked);
  cb.current = onBlocked;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      showPasteWarning();
      cb.current?.();
    };
    const onPaste = (e: Event) => block(e);
    const onDrop = (e: Event) => {
      const dt = (e as DragEvent).dataTransfer;
      if (dt && (dt.types.includes('text/plain') || dt.types.includes('text/html') || dt.types.includes('Text'))) block(e);
    };
    const onBeforeInput = (e: Event) => {
      const t = (e as InputEvent).inputType;
      if (t === 'insertFromPaste' || t === 'insertFromPasteAsQuotation' || t === 'insertFromDrop' || t === 'insertFromYank') block(e);
      // normal typing (insertText, deleteContentBackward, insertLineBreak, IME composition...) is never touched
    };
    el.addEventListener('paste', onPaste);
    el.addEventListener('drop', onDrop);
    el.addEventListener('beforeinput', onBeforeInput);
    return () => {
      el.removeEventListener('paste', onPaste);
      el.removeEventListener('drop', onDrop);
      el.removeEventListener('beforeinput', onBeforeInput);
    };
  }, [ref]);
};

export const GuardedTextarea: React.FC<Props<React.TextareaHTMLAttributes<HTMLTextAreaElement>>> = ({ onPasteBlocked, ...rest }) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  useBlockPaste(ref, onPasteBlocked);
  return <textarea ref={ref} autoComplete="off" spellCheck {...rest} />;
};

export const GuardedInput: React.FC<Props<React.InputHTMLAttributes<HTMLInputElement>>> = ({ onPasteBlocked, ...rest }) => {
  const ref = useRef<HTMLInputElement>(null);
  useBlockPaste(ref, onPasteBlocked);
  return <input ref={ref} autoComplete="off" {...rest} />;
};
