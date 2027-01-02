'use client';

import { useEffect } from 'react';

// One place for press feedback on every button, link and icon control in the app.
// It listens on the document, so new components get it without any extra code.
//   press    -> the control shrinks a little, then springs back in 120ms
//   tint     -> a faint layer in the text colour while held
//   ripple   -> from the touch point, on primary and icon buttons (or anything with data-ripple)
//   haptic   -> a 10ms tap on touch devices that can vibrate
// Opt a control out with data-press="off".

const PRESSABLE = 'button, a[href], summary, [role="button"], [role="tab"], [role="switch"], [role="option"]';
const PRIMARY = '[data-ripple], .bg-accent-strong, .bg-highlight, .bg-accent';

const PRESS_MS = 80;
const RELEASE_MS = 120;
const SPRING = 'cubic-bezier(0.2, 0.9, 0.3, 1.15)';
// On touch screens, wait briefly so that starting a scroll does not look like a press
const TOUCH_DELAY_MS = 50;
const SCROLL_SLOP = 10;

interface Press {
  el: HTMLElement;
  x: number;
  y: number;
  pointerId: number | null;
  timer: number;
  shown: boolean;
  shrink?: Animation;
  layer?: HTMLDivElement;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function target(from: EventTarget | null): HTMLElement | null {
  const el = from instanceof Element ? from.closest<HTMLElement>(PRESSABLE) : null;
  if (!el || el.dataset.press === 'off' || el.matches(':disabled, [aria-disabled="true"]')) return null;
  // Links inside a sentence are left alone
  return getComputedStyle(el).display === 'inline' ? null : el;
}

// The tint and ripple are drawn in their own layer on top of the control, so nothing is added
// inside it. It never receives clicks or touches.
function drawLayer(press: Press) {
  const { el } = press;
  const box = el.getBoundingClientRect();
  const style = getComputedStyle(el);

  const layer = document.createElement('div');
  layer.className = 'press-layer';
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    borderRadius: style.borderRadius,
    color: style.color,
  });

  const tint = document.createElement('span');
  tint.className = 'press-tint';
  layer.appendChild(tint);

  const iconOnly = box.width <= 48 && box.height <= 48;
  if (!reducedMotion() && (iconOnly || el.matches(PRIMARY))) {
    // Keyboard presses have no touch point, so they start from the middle
    const x = press.pointerId === null ? box.width / 2 : press.x - box.left;
    const y = press.pointerId === null ? box.height / 2 : press.y - box.top;
    const radius = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
    const ripple = document.createElement('span');
    ripple.className = 'press-ripple';
    Object.assign(ripple.style, {
      left: `${x - radius}px`,
      top: `${y - radius}px`,
      width: `${radius * 2}px`,
      height: `${radius * 2}px`,
    });
    layer.appendChild(ripple);
    ripple.animate(
      [
        { transform: 'scale(0.15)', opacity: 0.28 },
        { transform: 'scale(1)', opacity: 0.12 },
      ],
      { duration: 380, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' },
    );
  }

  document.body.appendChild(layer);
  press.layer = layer;
}

function show(press: Press) {
  if (press.shown) return;
  press.shown = true;
  drawLayer(press);
  if (reducedMotion()) return;
  // Small controls move a bit more than wide ones, so both read as the same press
  const scale = press.el.offsetWidth > 160 ? 0.97 : 0.95;
  press.shrink = press.el.animate([{ scale }], { duration: PRESS_MS, easing: 'ease-out', fill: 'forwards' });
}

function release(press: Press) {
  window.clearTimeout(press.timer);
  const { el, shrink, layer } = press;
  if (shrink) {
    const from = getComputedStyle(el).scale;
    shrink.cancel();
    el.animate([{ scale: from === 'none' ? 1 : from }, { scale: 1 }], { duration: RELEASE_MS, easing: SPRING });
  }
  if (layer) {
    const fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' });
    fade.onfinish = () => layer.remove();
  }
}

export function TouchFeedback() {
  useEffect(() => {
    let press: Press | null = null;

    const start = (el: HTMLElement, x: number, y: number, pointerId: number | null, delay: number) => {
      if (press) release(press);
      const next: Press = { el, x, y, pointerId, timer: 0, shown: false };
      press = next;
      if (delay) next.timer = window.setTimeout(() => show(next), delay);
      else show(next);
    };

    // tapped: the finger lifted on the control, so a quick tap still gets its feedback
    const end = (tapped: boolean) => {
      if (!press) return;
      if (tapped) show(press);
      release(press);
      press = null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      const el = target(e.target);
      if (el) start(el, e.clientX, e.clientY, e.pointerId, e.pointerType === 'touch' ? TOUCH_DELAY_MS : 0);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (press && e.pointerId === press.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > SCROLL_SLOP) end(false);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (press && e.pointerId === press.pointerId) end(true);
    };
    const onCancel = () => end(false);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
      const el = target(e.target);
      if (el) start(el, 0, 0, null, 0);
    };
    const onKeyUp = () => {
      if (press && press.pointerId === null) end(true);
    };

    // Haptics go with the click, not the touch, so scrolling never buzzes
    const onClick = (e: MouseEvent) => {
      if (!('vibrate' in navigator) || !window.matchMedia('(pointer: coarse)').matches) return;
      if ((e as PointerEvent).pointerType === 'touch' && target(e.target)) navigator.vibrate(10);
    };

    const opts = { capture: true, passive: true } as const;
    document.addEventListener('pointerdown', onPointerDown, opts);
    document.addEventListener('pointermove', onPointerMove, opts);
    document.addEventListener('pointerup', onPointerUp, opts);
    document.addEventListener('pointercancel', onCancel, opts);
    document.addEventListener('scroll', onCancel, opts);
    document.addEventListener('keydown', onKeyDown, opts);
    document.addEventListener('keyup', onKeyUp, opts);
    document.addEventListener('click', onClick, opts);
    window.addEventListener('blur', onCancel);

    return () => {
      end(false);
      document.removeEventListener('pointerdown', onPointerDown, opts);
      document.removeEventListener('pointermove', onPointerMove, opts);
      document.removeEventListener('pointerup', onPointerUp, opts);
      document.removeEventListener('pointercancel', onCancel, opts);
      document.removeEventListener('scroll', onCancel, opts);
      document.removeEventListener('keydown', onKeyDown, opts);
      document.removeEventListener('keyup', onKeyUp, opts);
      document.removeEventListener('click', onClick, opts);
      window.removeEventListener('blur', onCancel);
    };
  }, []);

  return null;
}
