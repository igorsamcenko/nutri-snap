import { useEffect } from 'react';

const KEYBOARD_MIN_HEIGHT = 150;
const isTextField = element => Boolean(element?.matches?.(
  'textarea, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=file]):not([type=date]):not([type=range])'
));

/**
 * Клавіатура зменшує лише видиму частину екрана, а сторінка лишається високою,
 * тож низ опиняється під клавішами. Передаємо в стилі справжню видиму висоту.
 */
export function useVisibleArea() {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let fullHeight = 0;
    let width = 0;
    let wasOpen = false;

    const update = () => {
      const height = viewport?.height ?? window.innerHeight;
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        fullHeight = 0;
      }
      fullHeight = Math.max(fullHeight, height);
      const zoomed = (viewport?.scale ?? 1) > 1.01;
      const open = !zoomed && isTextField(document.activeElement) && fullHeight - height > KEYBOARD_MIN_HEIGHT;

      root.style.setProperty('--visible-height', `${Math.round(height)}px`);
      root.style.setProperty('--visible-top', `${Math.round(viewport?.offsetTop ?? 0)}px`);
      root.classList.toggle('keyboard-open', open);
      if (open && !wasOpen) document.activeElement.scrollIntoView?.({ block: 'nearest' });
      wasOpen = open;
    };

    update();
    const target = viewport || window;
    target.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);
    return () => {
      target.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', update);
      root.classList.remove('keyboard-open');
      root.style.removeProperty('--visible-height');
      root.style.removeProperty('--visible-top');
    };
  }, []);
}
