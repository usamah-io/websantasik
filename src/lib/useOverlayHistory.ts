'use client';

import { useEffect, useRef, useCallback } from 'react';

/**
 * Pushes a marker history entry whenever an overlay (menu, grid, search, lightbox) opens
 * so pressing the browser/Android Back button closes the overlay cleanly instead of leaving the page.
 *
 * Returns helper controls:
 * - closeWithHistory(): call when closing via UI (X button, backdrop click, Esc) so the marker entry is popped cleanly.
 * - consumeForNavigation(): call right before router.replace(href) when navigating out of an overlay (e.g. clicking a link inside Menu)
 *   so the temporary overlay entry is replaced cleanly by the destination page with zero ghost entries.
 */
export function useOverlayHistory(
  overlayKey: string,
  isOpen: boolean,
  onCloseFromBack: () => void
) {
  const hasEntryRef = useRef(false);
  const closingProgrammaticallyRef = useRef(false);
  const onCloseRef = useRef(onCloseFromBack);
  onCloseRef.current = onCloseFromBack;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (isOpen && !hasEntryRef.current) {
      const currentState =
        window.history.state && typeof window.history.state === 'object'
          ? window.history.state
          : {};
      if (currentState.__sanOverlay === overlayKey) {
        // Entry was already converted in-place (e.g. menu -> grid), adopt it without pushing a duplicate
        hasEntryRef.current = true;
        return;
      }
      // Pass only custom marker so Next.js 16's patched history.pushState attaches its own internal tree cleanly
      window.history.pushState({ __sanOverlay: overlayKey }, '');
      hasEntryRef.current = true;
    }
  }, [isOpen, overlayKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      if (closingProgrammaticallyRef.current) {
        closingProgrammaticallyRef.current = false;
        return;
      }
      if (!hasEntryRef.current) return;

      const activeOverlay = window.history.state?.__sanOverlay;
      // If our overlay marker is no longer on top of history, Back popped it -> close this overlay!
      if (activeOverlay !== overlayKey) {
        hasEntryRef.current = false;
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [overlayKey]);

  const closeWithHistory = useCallback(() => {
    if (typeof window !== 'undefined' && hasEntryRef.current) {
      hasEntryRef.current = false;
      if (window.history.state?.__sanOverlay === overlayKey) {
        closingProgrammaticallyRef.current = true;
        window.history.back();
      }
    }
    onCloseRef.current();
  }, [overlayKey]);

  const consumeForNavigation = useCallback(() => {
    hasEntryRef.current = false;
  }, []);

  const hasPushedEntry = useCallback(() => hasEntryRef.current, []);

  return {
    closeWithHistory,
    consumeForNavigation,
    hasPushedEntry,
  };
}
