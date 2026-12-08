const CONFETTI_COLORS = ['#670626', '#CDBDFF', '#FFBDC5', '#FEFFAF', '#004F49', '#78A2D2'];

export function triggerTaskConfetti(originEl?: HTMLElement | null): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.documentElement.classList.contains('calm-ui') || document.documentElement.classList.contains('gentle-ui')) return;

  let originX = window.innerWidth / 2;
  let originY = window.innerHeight / 2;

  if (originEl) {
    const rect = originEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      originX = rect.left + rect.width / 2;
      originY = rect.top + rect.height / 2;
    }
  }

  const count = 14;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    dot.className = 'confetti-dot';
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const distance = 28 + Math.random() * 44;
    const tx = Math.cos(angle) * distance;
    const ty = Math.sin(angle) * distance - 12;
    const rot = Math.round((Math.random() - 0.5) * 320);

    dot.style.left = `${originX - 4}px`;
    dot.style.top = `${originY - 4}px`;
    dot.style.backgroundColor = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    dot.style.setProperty('--tx', `${tx.toFixed(1)}px`);
    dot.style.setProperty('--ty', `${ty.toFixed(1)}px`);
    dot.style.setProperty('--rot', `${rot}deg`);

    document.body.appendChild(dot);
    window.setTimeout(() => {
      dot.remove();
    }, 680);
  }
}
