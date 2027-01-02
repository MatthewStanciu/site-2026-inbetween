const index = document.querySelector<HTMLElement>('[data-writing-index]');

if (index) {
  const checkbox = index.querySelector<HTMLInputElement>('[data-show-notes]')!;
  const control = checkbox.closest<HTMLElement>('label')!;
  const list = index.querySelector<HTMLUListElement>('[data-writing-filter-list]')!;
  const items = Array.from(list.children) as HTMLLIElement[];
  const empty = index.querySelector<HTMLElement>('[data-writing-empty]')!;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const animations = new Set<Animation>();

  function visibleItems() {
    return items.filter((item) => !item.hidden);
  }

  function applyVisibility(showNotes: boolean) {
    for (const item of items) {
      item.hidden = item.dataset.writingType === 'note' && !showNotes;
    }
    empty.hidden = visibleItems().length > 0;
    empty.textContent = 'No writing yet.';
    checkbox.checked = showNotes;
  }

  function animate(element: HTMLElement, keyframes: Keyframe[], duration: number) {
    const animation = element.animate(keyframes, {
      duration,
      easing: 'cubic-bezier(0.2, 0, 0, 1)',
    });
    animations.add(animation);
    void animation.finished.then(
      () => animations.delete(animation),
      () => animations.delete(animation),
    );
    return animation;
  }

  function update(showNotes: boolean) {
    // Read the current visual positions before cancelling an interrupted toggle.
    const before = new Map(visibleItems().map((item) => [item, item.getBoundingClientRect()]));
    for (const animation of animations) animation.cancel();
    animations.clear();
    for (const ghost of list.querySelectorAll('[data-writing-exit]')) ghost.remove();

    const motion = !reducedMotion.matches && typeof list.animate === 'function';
    const origin = list.getBoundingClientRect();
    if (motion && !showNotes) {
      for (const [item, rect] of before) {
        if (item.dataset.writingType !== 'note') continue;
        // Exit copies leave the real list immediately, so remaining posts can
        // move into place while the old note fades out without affecting focus.
        const ghost = item.cloneNode(true) as HTMLLIElement;
        ghost.removeAttribute('data-writing-type');
        ghost.dataset.writingExit = '';
        ghost.setAttribute('aria-hidden', 'true');
        ghost.inert = true;
        Object.assign(ghost.style, {
          position: 'absolute',
          top: `${rect.top - origin.top}px`,
          left: `${rect.left - origin.left}px`,
          width: `${rect.width}px`,
          margin: '0',
          pointerEvents: 'none',
        });
        list.append(ghost);
        void animate(
          ghost,
          [
            { opacity: 1, transform: 'translateY(0)' },
            { opacity: 0, transform: 'translateY(-6px)' },
          ],
          160,
        ).finished.then(
          () => ghost.remove(),
          () => ghost.remove(),
        );
      }
    }

    applyVisibility(showNotes);
    if (motion) {
      for (const item of visibleItems()) {
        const previous = before.get(item);
        if (previous) {
          const offset = previous.top - item.getBoundingClientRect().top;
          if (Math.abs(offset) > 0.5)
            animate(
              item,
              [{ transform: `translateY(${offset}px)` }, { transform: 'translateY(0)' }],
              240,
            );
        } else {
          animate(
            item,
            [
              { opacity: 0, transform: 'translateY(-6px)' },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            220,
          );
        }
      }
    }

    const url = new URL(window.location.href);
    url.searchParams.set('notes', showNotes ? '1' : '0');
    window.history.replaceState(window.history.state, '', url);
  }

  const preference = new URL(window.location.href).searchParams.get('notes');
  applyVisibility(preference === null ? checkbox.checked : preference === '1');
  control.hidden = false;
  checkbox.addEventListener('change', () => update(checkbox.checked));
  // Keep visibility and checkbox state in sync when returning via browser history.
  window.addEventListener('pageshow', () => {
    const preference = new URL(window.location.href).searchParams.get('notes');
    applyVisibility(preference === null ? checkbox.checked : preference === '1');
  });
}
