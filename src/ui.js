// меню: вкладка открывает свой список вариантов
export function menu(nav, groups, wake) {
  const row = nav.querySelector('.row'), sub = nav.querySelector('#sub');
  let open = null;
  const add = (parent, cls, html, fn) => { const b = document.createElement('button'); b.className = cls; b.innerHTML = html; b.onclick = fn; parent.append(b); return b; };
  const tabs = groups.map((g, n) => add(row, 'tab', '', () => { wake(); open = open === n ? null : n; draw(); }));
  function draw() {
    groups.forEach((g, n) => {
      tabs[n].innerHTML = `<b>${g.icon}</b><span>${g.title}</span><small>${g.options[g.get()] ?? 'выбрать'}</small>`;
      tabs[n].className = n === open ? 'tab on' : 'tab';
    });
    sub.replaceChildren();
    if (open === null) return;
    const g = groups[open], long = g.options.length > 5;
    sub.className = long ? 'list' : 'chips';
    g.options.forEach((name, i) => add(sub, g.get() === i ? 'on' : '', name, () => {
      g.set(i);
      if (long) { open = null; nav.classList.remove('open'); }
      draw();
    }));
  }
  draw();
  return draw;
}
