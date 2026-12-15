import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

export type DialogVariant = 'modal' | 'drawer' | 'palette';

interface DialogShellProps {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  ariaLabel?: string;
  variant?: DialogVariant;
  panelClassName: string;
  onPanelKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void;
  children: ReactNode;
}

const BACKDROP_CLASS: Record<DialogVariant, string> = {
  modal: 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/20 backdrop-blur-[5px]',
  drawer: 'fixed inset-0 z-50 flex justify-end bg-slate-900/18 backdrop-blur-[3px]',
  palette: 'fixed inset-0 z-50 flex items-start justify-center pt-[11vh] px-4 bg-slate-900/20 backdrop-blur-[5px]',
};

/**
 * Unified accessible dialog/drawer/palette shell:
 * - Renders semantic role="dialog" + aria-modal="true" + aria-labelledby/aria-label
 * - Closes reliably on Escape from anywhere inside or outside the panel
 * - Captures trigger element on open and restores keyboard focus on close
 */
export function DialogShell({
  open,
  onClose,
  labelledBy,
  ariaLabel,
  variant = 'modal',
  panelClassName,
  onPanelKeyDown,
  children,
}: DialogShellProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  // Capture focus on open & restore focus on close
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      wasOpenRef.current = true;

      // Focus the dialog container if no descendant grabbed autofocus
      const frame = requestAnimationFrame(() => {
        const panel = panelRef.current;
        if (panel && !panel.contains(document.activeElement)) {
          panel.focus({ preventScroll: true });
        }
      });
      return () => cancelAnimationFrame(frame);
    }

    if (!open && wasOpenRef.current) {
      wasOpenRef.current = false;
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    }
  }, [open]);

  // Restore focus if unmounted while open
  useEffect(() => {
    return () => {
      if (wasOpenRef.current) {
        const prev = previousFocusRef.current;
        if (prev && document.contains(prev)) {
          prev.focus({ preventScroll: true });
        }
      }
    };
  }, []);

  // Global Escape handler while open
  useEffect(() => {
    if (!open) return;
    const onDocKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onDocKeyDown);
    return () => document.removeEventListener('keydown', onDocKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={BACKDROP_CLASS[variant]}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={ariaLabel}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onPanelKeyDown}
        className={`${panelClassName} outline-none`}
      >
        {children}
      </div>
    </div>
  );
}
