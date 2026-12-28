/* One touch event adapter; all visual feedback comes from NICSettings.buttonInteractionCss. */
(() => {
  'use strict';
  const timers = new WeakMap();
  const pressed = new Map();
  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    const selector = window.NICSettings?.buttonFeedbackSelector;
    if (!selector) return;
    const nodes = event.composedPath().filter(node => node instanceof Element);
    if (nodes.some(node => node.matches('[inert], :disabled, [aria-disabled="true"]'))) return;
    const button = nodes.find(node => node.matches(selector));
    if (!button) return;
    clearTimeout(timers.get(button));
    pressed.set(event.pointerId, button);
    button.classList.add('nic-touch-feedback');
    timers.set(button, setTimeout(() => button.classList.remove('nic-touch-feedback'), 180));
    if (typeof navigator.vibrate === 'function') navigator.vibrate(12);
  }, { passive: true });
  document.addEventListener('pointerup', event => pressed.delete(event.pointerId), { passive: true });
  document.addEventListener('pointercancel', event => {
    const button = pressed.get(event.pointerId);
    if (!button) return;
    clearTimeout(timers.get(button));
    button.classList.remove('nic-touch-feedback');
    pressed.delete(event.pointerId);
  }, { passive: true });
})();
