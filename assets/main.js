(() => {
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Odometer markup (built always; animated with GSAP) ---------- */
  const DIGITS = 30;
  const buildOdo = (el) => {
    const value = el.dataset.value;
    if (!value) return;
    el.setAttribute('aria-label', el.dataset.label || value);
    el.setAttribute('role', 'img');
    el.textContent = '';
    [...value].forEach((ch) => {
      if (/\d/.test(ch)) {
        const d = document.createElement('span');
        d.className = 'odo-d';
        const s = document.createElement('span');
        s.className = 'odo-s';
        s.innerHTML = Array.from({ length: DIGITS }, (_, n) => `<span>${n % 10}</span>`).join('');
        s.dataset.target = String(20 + Number(ch));
        d.appendChild(s);
        el.appendChild(d);
      } else {
        const c = document.createElement('span');
        c.className = 'odo-c';
        c.textContent = ch;
        el.appendChild(c);
      }
    });
  };
  document.querySelectorAll('.odo').forEach(buildOdo);
  const odoEnd = (s) => -(Number(s.dataset.target) / DIGITS) * 100;
  const settleOdos = () => document.querySelectorAll('.odo-s').forEach((s) => { s.style.transform = `translateY(${odoEnd(s)}%)`; });


  /* ---------- Carta: product sheet (stamp card) with previous / next ---------- */
  const sheet = document.getElementById('product');
  if (sheet) {
    const q = (sel) => sheet.querySelector(sel);
    const card = q('.pd-card'), stamp = q('.pd-stamp'), photo = q('#pd-img'), priceEl = q('#pd-price');
    const info = '.pd-group, .pd-name, .pd-brush, .pd-desc, .pd-price-row, .pd-credit';
    const anim = () => window.gsap && matchMedia('(prefers-reduced-motion: no-preference)').matches;
    const pad = (n) => String(n).padStart(2, '0');
    const end = (el) => -(Number(el.dataset.target) / DIGITS) * 100;
    let opener = null, tl = null, list = [], index = 0;

    const nameOf = (item) => (item.classList.contains('slot') ? item.querySelector('.slot-name').textContent : item.querySelector('.name').firstChild.textContent.trim());
    const descFor = (name) => {
      const row = [...document.querySelectorAll('.menu-item')].find((li) => nameOf(li).startsWith(name));
      return row ? row.querySelector('p').textContent : '';
    };
    const read = (item) => {
      if (item.classList.contains('slot')) {
        const name = nameOf(item);
        return { name, group: 'Bebidas de temporada', desc: descFor(name) || item.querySelector('.slot-meta').textContent, price: item.querySelector('.slot-price').dataset.value };
      }
      const nameEl = item.querySelector('.name');
      return {
        name: nameOf(item),
        mark: nameEl.querySelector('.mark')?.textContent || '',
        leaf: !!nameEl.querySelector('.leaf'),
        group: item.closest('.menu-group').querySelector('h2').firstChild.textContent.trim(),
        desc: item.querySelector('p').textContent,
        price: item.querySelector('.price').textContent.trim(),
      };
    };

    // Fill the sheet with one product; the price odometer is rebuilt every time.
    const render = (i) => {
      index = (i + list.length) % list.length;
      const item = list[index];
      const d = read(item);
      q('#pd-name').textContent = d.name;
      q('#pd-group').textContent = d.mark ? `${d.group} · ${d.mark}` : d.group;
      card.classList.toggle('has-leaf', !!d.leaf);
      q('#pd-desc').textContent = d.desc;
      q('#pd-credit').textContent = item.dataset.credit || 'Foto referencial';
      photo.src = item.dataset.img || 'assets/img/interior.webp';
      photo.alt = `${d.name} (foto referencial)`;
      photo.style.objectPosition = item.dataset.pos || '';
      priceEl.dataset.value = d.price.replace(/\s/g, '');
      priceEl.dataset.label = d.price.replace('$', '').replace('+', 'más ') + ' pesos';
      buildOdo(priceEl);
      q('#pd-count').textContent = `${pad(index + 1)} / ${pad(list.length)}`;
      q('.pd-prev').setAttribute('aria-label', `Anterior: ${nameOf(list[(index - 1 + list.length) % list.length])}`);
      q('.pd-next').setAttribute('aria-label', `Siguiente: ${nameOf(list[(index + 1) % list.length])}`);
      // warm the neighbours so the next step shows its photo at once
      [index + 1, index - 1].forEach((n) => { const im = new Image(); im.src = list[(n + list.length) % list.length].dataset.img || ''; });
    };
    const settle = () => sheet.querySelectorAll('.odo-s').forEach((el) => { el.style.transform = `translateY(${end(el)}%)`; });
    const roll = (t, at) => t.fromTo(sheet.querySelectorAll('.odo-s'), { yPercent: 0 }, { yPercent: (i, el) => end(el), duration: 2.4, stagger: 0.14, ease: 'expo.out' }, at);
    const pop = (t, at) => t.fromTo('.pd-hearts .pd-heart, .pd-sparks .spark', { scale: 0, rotation: -30, autoAlpha: 0 }, { scale: 1, rotation: 0, autoAlpha: 1, duration: 0.9, stagger: 0.08, ease: 'back.out(2.2)' }, at);
    const idle = () => {
      gsap.to('.pd-hearts .pd-heart, .pd-sparks .spark', { y: -8, rotation: 8, duration: 2, yoyo: true, repeat: -1, ease: 'sine.inOut', stagger: { each: 0.3, from: 'random' } });
      gsap.to('.pd-character', { y: -8, rotation: -2, duration: 2.4, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    };
    const focusClose = () => q('.pd-close').focus({ preventScroll: true });

    const open = (item) => {
      list = [...document.querySelectorAll(item.classList.contains('slot') ? '.slot' : '.menu-item')];
      opener = item.querySelector('.pd-open');
      render(list.indexOf(item));
      sheet.hidden = false;
      document.documentElement.classList.add('sheet-open');
      if (!anim()) { settle(); focusClose(); return; }

      // Slow entrance: the card leaves the row, the stamp drops onto it, the photo develops, the price rolls.
      const from = item.getBoundingClientRect(), to = card.getBoundingClientRect();
      tl && tl.kill();
      tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
        .fromTo('.pd-backdrop', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.9, ease: 'power2.out' }, 0)
        .fromTo(card, {
          x: from.left + from.width / 2 - (to.left + to.width / 2), y: from.top + from.height / 2 - (to.top + to.height / 2),
          scale: 0.35, rotation: -6, autoAlpha: 0,
        }, { x: 0, y: 0, scale: 1, rotation: 0, autoAlpha: 1, duration: 1.6 }, 0)
        .add(focusClose, 0.15)
        .fromTo(stamp, { y: -90, rotation: -24, scale: 1.25, autoAlpha: 0 }, { y: 0, rotation: -4, scale: 1, autoAlpha: 1, duration: 1.8, ease: 'elastic.out(1, 0.75)' }, 0.45)
        .fromTo(photo, { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.3 }, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.6, ease: 'power3.inOut' }, 0.8)
        .fromTo(sheet.querySelectorAll(info), { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1.2, stagger: 0.1 }, 0.9)
        .fromTo('.pd-brush path', { strokeDashoffset: 260 }, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut' }, 1.1)
        .fromTo('.pd-nav', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }, 1.4)
        .fromTo('.pd-character', { yPercent: 70, rotation: 12, autoAlpha: 0 }, { yPercent: 0, rotation: -6, autoAlpha: 1, duration: 1.6, ease: 'back.out(1.4)' }, 1.3);
      roll(tl, 1.2);
      pop(tl, 1.5);
      tl.add(idle);
    };

    // Step to the previous (-1) or next (1) product without closing the sheet.
    const go = (dir) => {
      if (sheet.hidden || list.length < 2) return;
      if (!anim()) { render(index + dir); settle(); return; }
      // finish any step in flight first (finishing an exit starts its entrance, so finish that too)
      if (tl) { const t = tl; t.progress(1).kill(); if (tl !== t) tl.progress(1).kill(); }
      gsap.killTweensOf('.pd-hearts .pd-heart, .pd-sparks .spark');
      const enter = () => {
        render(index + dir);
        // built after render so it targets the new odometer strips
        tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
          .fromTo(stamp, { x: dir * 140, rotation: -4 + dir * 16, autoAlpha: 0 }, { x: 0, rotation: -4, autoAlpha: 1, duration: 1.3, ease: 'elastic.out(1, 0.8)' })
          .fromTo(photo, { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.25 }, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.1, ease: 'power3.inOut' }, '<0.1')
          .fromTo(sheet.querySelectorAll(info), { x: dir * 40, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.9, stagger: 0.06 }, '<0.15')
          .fromTo('.pd-brush path', { strokeDashoffset: 260 }, { strokeDashoffset: 0, duration: 1, ease: 'power2.inOut' }, '<0.2');
        roll(tl, '<0.1');
        pop(tl, '<0.2');
        tl.add(idle);
      };
      tl = gsap.timeline({ onComplete: enter })
        .to(stamp, { x: -dir * 120, rotation: -4 - dir * 14, autoAlpha: 0, duration: 0.45, ease: 'power2.in' }, 0)
        .to(sheet.querySelectorAll(info), { x: -dir * 40, autoAlpha: 0, duration: 0.35, stagger: 0.03, ease: 'power2.in' }, 0)
        .to('.pd-hearts .pd-heart, .pd-sparks .spark', { scale: 0, duration: 0.3, ease: 'power2.in' }, 0);
    };

    const close = () => {
      if (sheet.hidden) return;
      const done = () => {
        sheet.hidden = true;
        document.documentElement.classList.remove('sheet-open');
        if (window.gsap) { gsap.killTweensOf('.pd-hearts .pd-heart, .pd-sparks .spark, .pd-character'); gsap.set(card, { clearProps: 'all' }); }
        // focus returns to the product the visitor ended on
        (list[index]?.querySelector('.pd-open') || opener)?.focus({ preventScroll: true });
      };
      if (!anim()) { done(); return; }
      tl && tl.kill();
      gsap.timeline({ onComplete: done })
        .to(card, { y: 60, rotation: 3, scale: 0.92, autoAlpha: 0, duration: 0.6, ease: 'power2.in' }, 0)
        .to('.pd-backdrop', { autoAlpha: 0, duration: 0.6, ease: 'power2.in' }, 0.1);
    };

    document.querySelectorAll('.menu-item, .slot').forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pd-open';
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.setAttribute('aria-label', `Ver ${nameOf(item)}`);
      btn.addEventListener('click', () => open(item));
      item.appendChild(btn);
    });
    q('.pd-prev').addEventListener('click', () => go(-1));
    q('.pd-next').addEventListener('click', () => go(1));
    sheet.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });

    // Swipe left / right on touch screens
    let sx = null, sy = 0;
    card.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
    card.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
    });

    document.addEventListener('keydown', (e) => {
      if (sheet.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'Tab') {
        const f = [q('.pd-close'), q('.pd-prev'), q('.pd-next')];
        const at = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
  }

  if (!window.gsap || !window.ScrollTrigger) { settleOdos(); return; }

  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(SplitText);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const EASE = 'expo.out';

  const mm = gsap.matchMedia();
  mm.add({
    motion: '(prefers-reduced-motion: no-preference)',
    hover: '(hover: hover) and (pointer: fine)',
  }, (ctx) => {
    const { motion, hover } = ctx.conditions;
    if (!motion) { settleOdos(); return; }

    /* ---------- Hero intro ---------- */
    if ($('.hero')) {
      const tl = gsap.timeline({ defaults: { ease: EASE } });
      tl.from('[data-anim="nav"] > *', { y: -24, autoAlpha: 0, duration: 1.1, stagger: 0.08 })
        .from('.ring-line', { scale: 0.7, autoAlpha: 0, duration: 1.8 }, 0.1)
        .from('.ring-text', { scale: 0.88, autoAlpha: 0, duration: 1.8 }, 0.25)
        .fromTo('.character-wrap',
          { clipPath: 'inset(0% 0% 100% 0%)', filter: 'blur(8px)' },
          { clipPath: 'inset(0% 0% 0% 0%)', filter: 'blur(0px)', duration: 2, ease: 'power2.inOut' }, 0.35)
        .from('[data-anim="meta"] > *', { y: 18, autoAlpha: 0, duration: 1, stagger: 0.1 }, 1.4);

      gsap.to('.ring-text', { rotation: 360, duration: 90, repeat: -1, ease: 'none', transformOrigin: '50% 50%' });
      gsap.to('.character', { y: -12, rotation: -1.5, duration: 2.8, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 2.4 });
      gsap.fromTo('.scroll-cue i', { scaleY: 0 }, { scaleY: 1, duration: 1.3, repeat: -1, yoyo: true, ease: 'power2.inOut', transformOrigin: 'top' });
      gsap.to('.ring', {
        yPercent: 16, scale: 0.9, ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
      });
    }

    /* ---------- Scroll in AND out: text enters, holds, then leaves ---------- */
    const inOut = (targets, trigger, from, to, o = {}) => {
      const tl = gsap.timeline({ scrollTrigger: { trigger, start: o.start || 'top 95%', end: o.end || 'bottom 5%', scrub: 0.6 } });
      tl.from(targets, { ...from, duration: 1, stagger: o.stagger || 0, ease: 'power2.out' })
        .to({}, { duration: o.hold || 2.4 })
        .to(targets, { ...to, duration: 1, stagger: o.stagger || 0, ease: 'power2.in', immediateRender: false });
      return tl;
    };
    const pinnedArea = (el) => !!el.closest('.specials');

    /* ---------- Specialties: pinned table with five coffees ---------- */
    const sp = $('.specials');
    if (sp) {
      const items = $$('.sp-item', sp);
      const steps = items.length - 1;
      let current = 0;
      const show = (idx) => {
        if (idx === current) return;
        const prev = items[current], next = items[idx];
        current = idx;
        gsap.killTweensOf(items);
        items.forEach((it) => { if (it !== prev && it !== next) { gsap.set(it, { autoAlpha: 0 }); it.classList.remove('active'); } });
        gsap.to(prev, { yPercent: -30, autoAlpha: 0, filter: 'blur(6px)', duration: 0.3, ease: 'power2.in', onComplete: () => prev.classList.remove('active') });
        next.classList.add('active');
        gsap.fromTo(next, { yPercent: 30, autoAlpha: 0, filter: 'blur(6px)' }, { yPercent: 0, autoAlpha: 1, filter: 'blur(0px)', duration: 0.8, ease: EASE, delay: 0.3 });
        items.forEach((it, i) => it.setAttribute('aria-hidden', String(i !== idx)));
      };
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: sp, start: 'top top', end: '+=420%', pin: true, scrub: 0.8,
          snap: { snapTo: 1 / steps, duration: { min: 0.3, max: 0.8 }, ease: 'power2.inOut' },
          onUpdate: (self) => show(Math.round(self.progress * steps)),
        },
      });
      tl.to('.table-rot', { rotation: -(360 / items.length) * steps }, 0)
        .to('.sp-progress i', { scaleX: 1 }, 0);
      gsap.from('.table-wrap', { scale: 0.8, rotation: 40, autoAlpha: 0, duration: 1.6, ease: EASE, scrollTrigger: { trigger: sp, start: 'top 70%' } });
    }

    /* ---------- Split headings: words rise in and lift out with the scroll ---------- */
    $$('[data-anim="split"]').forEach((el) => {
      if (!window.SplitText) { inOut(el, el, { y: 30, autoAlpha: 0 }, { y: -30, autoAlpha: 0 }); return; }
      SplitText.create(el, {
        type: 'lines,words', mask: 'lines', autoSplit: true,
        onSplit: (self) => (pinnedArea(el)
          ? gsap.from(self.words, { yPercent: 115, rotation: 4, duration: 1.2, stagger: 0.045, ease: EASE, scrollTrigger: { trigger: el, start: 'top 85%' } })
          : inOut(self.words, el, { yPercent: 115, rotation: 4 }, { yPercent: -115, rotation: -3 }, { stagger: 0.06, start: 'top 92%', end: 'bottom 8%' })),
      });
    });

    /* ---------- Statement: words light up, then dim again ---------- */
    const statement = $('[data-anim="statement"]');
    if (statement && window.SplitText) {
      SplitText.create(statement, {
        type: 'words', autoSplit: true,
        onSplit: (self) => {
          const tl = gsap.timeline({ scrollTrigger: { trigger: statement, start: 'top 85%', end: 'bottom 10%', scrub: 0.6 } });
          tl.fromTo(self.words, { opacity: 0.12 }, { opacity: 1, stagger: 0.04, ease: 'none' })
            .to({}, { duration: 0.6 })
            .to(self.words, { opacity: 0.12, stagger: 0.04, ease: 'none' });
          return tl;
        },
      });
    }

    /* ---------- Text blocks: fade up in, drift up out ---------- */
    $$('[data-anim="fade"]').forEach((el) => {
      if (pinnedArea(el)) { gsap.from(el, { y: 28, autoAlpha: 0, duration: 1.3, ease: EASE, scrollTrigger: { trigger: el, start: 'top 90%' } }); return; }
      inOut(el, el, { y: 40, autoAlpha: 0 }, { y: -40, autoAlpha: 0 });
    });

    /* ---------- Hero meta leaves as the hero scrolls away ---------- */
    if ($('.hero')) {
      gsap.to('[data-anim="meta"]', { autoAlpha: 0, y: -30, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '45% top', scrub: true } });
    }

    /* ---------- Info column + odometers ---------- */
    const runOdo = (root) => {
      $$('.odo-s', root).forEach((s, i) => {
        gsap.fromTo(s, { yPercent: 0 }, { yPercent: odoEnd(s), duration: 2.4, delay: i * 0.12, ease: 'expo.out' });
      });
    };
    $$('[data-anim="info"]').forEach((el) => {
      ScrollTrigger.create({ trigger: el, start: 'top 82%', once: true, onEnter: () => runOdo(el) });
      $$(':scope > div', el).forEach((row) => inOut(row, row, { x: -24, autoAlpha: 0 }, { x: 24, autoAlpha: 0 }, { start: 'top 98%', end: 'bottom 2%' }));
    });
    $$('.odo').forEach((o) => {
      if (o.closest('[data-anim="info"]') || o.closest('.product')) return;
      // Carta prices roll every time their row comes back into view; other counters roll once.
      if (o.classList.contains('price')) {
        ScrollTrigger.create({ trigger: o, start: 'top 92%', end: 'bottom 8%', onEnter: () => runOdo(o), onEnterBack: () => runOdo(o) });
      } else {
        ScrollTrigger.create({ trigger: o, start: 'top 90%', once: true, onEnter: () => runOdo(o) });
      }
    });

    /* ---------- Photos: clip reveal + parallax ---------- */
    $$('[data-anim="photo"]').forEach((ph) => {
      const img = $('img', ph);
      const tl = gsap.timeline({ scrollTrigger: { trigger: ph, start: 'top 88%' } });
      tl.fromTo(ph, { clipPath: 'inset(16% 12% 16% 12%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.8, ease: EASE })
        .fromTo(img, { scale: 1.3, filter: 'blur(6px)' }, { scale: 1, filter: 'blur(0px)', duration: 2, ease: EASE }, 0);
      const inner = $('.ph-in', ph);
      if (inner) {
        gsap.fromTo(inner, { yPercent: -Number(inner.dataset.speed || 6) }, {
          yPercent: Number(inner.dataset.speed || 6), ease: 'none',
          scrollTrigger: { trigger: ph, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      }
    });

    /* ---------- Horizontal gallery: drifts sideways as you scroll ---------- */
    $$('[data-anim="gallery"]').forEach((gal) => {
      const track = $('.g-track', gal);
      gal.style.overflow = 'hidden';
      gsap.to(track, {
        x: () => -Math.max(0, track.scrollWidth - innerWidth), ease: 'none',
        scrollTrigger: { trigger: gal, start: 'top bottom', end: 'bottom top', scrub: 1, invalidateOnRefresh: true },
      });
      const items = $$('.g-item', gal);
      gsap.fromTo(items, { clipPath: 'inset(100% 0% 0% 0%)' }, {
        clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, stagger: 0.1, ease: 'power3.inOut',
        scrollTrigger: { trigger: gal, start: 'top 85%' },
      });
      gsap.fromTo(items.map((i) => $('img', i)), { scale: 1.25 }, {
        scale: 1, duration: 1.8, stagger: 0.1, ease: EASE, scrollTrigger: { trigger: gal, start: 'top 85%' },
      });
    });

    /* ---------- Social tiles ---------- */
    $$('[data-anim="tiles"]').forEach((el) => {
      gsap.from(el.children, { y: 40, scale: 0.92, autoAlpha: 0, duration: 1.2, stagger: 0.07, ease: EASE, scrollTrigger: { trigger: el, start: 'top 88%' } });
    });

    /* ---------- Sticky bottom bar: after the hero, gone over the footer ---------- */
    const bar = $('.sticky-bar');
    if (bar && $('.hero')) {
      gsap.set(bar, { yPercent: 100 });
      let inRange = false, inPin = false;
      const sync = () => gsap.to(bar, { yPercent: inRange && !inPin ? 0 : 100, duration: 0.7, ease: EASE, overwrite: true });
      ScrollTrigger.create({
        trigger: '.hero', start: 'bottom 75%', endTrigger: 'footer', end: 'top bottom',
        onToggle: (self) => { inRange = self.isActive; sync(); },
      });
      const pinned = ScrollTrigger.getAll().find((t) => t.pin);
      if (pinned) {
        ScrollTrigger.create({
          trigger: pinned.trigger, start: () => pinned.start, end: () => pinned.end,
          onToggle: (self) => { inPin = self.isActive; sync(); },
        });
      }
    }

    /* ---------- Clip reveal (map) ---------- */
    $$('[data-anim="clip"]').forEach((el) => {
      gsap.fromTo(el, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'power3.inOut', scrollTrigger: { trigger: el, start: 'top 85%' } });
    });

    /* ---------- Lists: each row comes in and goes out on its own ---------- */
    $$('[data-anim="rows"], [data-anim="list"]').forEach((list) => {
      [...list.children].forEach((row) => {
        if (pinnedArea(row) || list.classList.contains('slots')) {
          gsap.from(row, { y: 36, autoAlpha: 0, duration: 1.1, ease: EASE, scrollTrigger: { trigger: row, start: 'top 92%' } });
          return;
        }
        inOut(row, row, { y: 36, autoAlpha: 0 }, { y: -36, autoAlpha: 0 }, { start: 'top 98%', end: 'bottom 2%', hold: 3 });
      });
    });

    /* ---------- Bobbing character ---------- */
    $$('[data-anim="bob"]').forEach((el) => {
      gsap.from(el, { y: 40, autoAlpha: 0, duration: 1.4, ease: EASE, scrollTrigger: { trigger: el, start: 'top 90%' } });
      gsap.to(el, { y: -12, rotation: 4, duration: 2.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    });

    /* ---------- Footer wordmark ---------- */
    $$('[data-anim="foot"]').forEach((el) => {
      if (!window.SplitText) return;
      SplitText.create(el, {
        type: 'chars', mask: 'chars',
        onSplit: (self) => gsap.from(self.chars, { yPercent: 110, stagger: 0.05, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 60%', scrub: 0.6 } }),
      });
    });

    /* ---------- Carta: slots ---------- */
    $$('.slots li').forEach((li, i) => {
      const target = li.querySelector('img') || li;
      gsap.to(target, { rotation: 360, duration: 30 + i * 4, repeat: -1, ease: 'none' });
    });

    /* ---------- Hover-only interactions ---------- */
    if (!hover) return;

    // Magnetic buttons
    $$('.magnet-zone').forEach((zone) => {
      const btn = $('.magnetic', zone);
      if (!btn) return;
      const label = $('span', btn);
      const bx = gsap.quickTo(btn, 'x', { duration: 0.6, ease: 'power3' });
      const by = gsap.quickTo(btn, 'y', { duration: 0.6, ease: 'power3' });
      const lx = gsap.quickTo(label, 'x', { duration: 0.6, ease: 'power3' });
      const ly = gsap.quickTo(label, 'y', { duration: 0.6, ease: 'power3' });
      zone.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        bx(x * 0.35); by(y * 0.45); lx(x * 0.15); ly(y * 0.2);
      });
      zone.addEventListener('pointerleave', () => {
        gsap.to([btn, label], { x: 0, y: 0, duration: 1, ease: 'elastic.out(1, 0.4)' });
      });
      btn.addEventListener('pointerdown', () => gsap.to(btn, { scale: 0.96, duration: 0.15 }));
      btn.addEventListener('pointerup', () => gsap.to(btn, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.5)' }));
    });

    // Hover image reveal: the index list and the carta rows that have a photo
    const float = $('.float');
    const lists = $$('.elements');
    if (float && lists.length) {
      const card = $('.float-card', float);
      gsap.set(float, { xPercent: -50, yPercent: -50, scale: 0.85, autoAlpha: 0 });
      const xTo = gsap.quickTo(float, 'x', { duration: 0.7, ease: 'power3' });
      const yTo = gsap.quickTo(float, 'y', { duration: 0.7, ease: 'power3' });
      const rTo = gsap.quickTo(float, 'rotation', { duration: 0.9, ease: 'power3' });
      let lastX = 0, shown = false, activeRow = null;

      const hide = () => {
        shown = false; activeRow = null;
        gsap.to(float, { autoAlpha: 0, scale: 0.85, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
      };
      const showRow = (row, e) => {
        if (activeRow === row) return;
        activeRow = row;
        if (!shown) { gsap.set(float, { x: e.clientX, y: e.clientY }); xTo(e.clientX, e.clientX); yTo(e.clientY, e.clientY); }
        shown = true;
        const img = new Image();
        img.src = row.dataset.img;
        img.alt = '';
        if (row.dataset.pos) img.style.objectPosition = row.dataset.pos;
        card.appendChild(img);
        gsap.fromTo(img, { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.25 }, {
          clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 0.8, ease: EASE,
          onComplete: () => { while (card.children.length > 1 && card.lastElementChild === img) card.firstElementChild.remove(); },
        });
        gsap.to(float, { autoAlpha: 1, scale: 1, duration: 0.5, ease: EASE, overwrite: 'auto' });
      };

      lists.forEach((list) => {
        list.addEventListener('pointermove', (e) => {
          xTo(e.clientX); yTo(e.clientY);
          rTo(gsap.utils.clamp(-10, 10, (e.clientX - lastX) * 0.6));
          lastX = e.clientX;
        });
        $$('[data-img]', list).forEach((row) => {
          const name = $('.el-name, .name', row);
          row.addEventListener('pointerenter', (e) => {
            showRow(row, e);
            gsap.to(name, { scale: 1.04, transformOrigin: list.classList.contains('menu') ? 'left center' : 'center', duration: 0.8, ease: EASE });
          });
          row.addEventListener('pointerleave', (e) => {
            gsap.to(name, { scale: 1, duration: 0.8, ease: EASE });
            // Leaving into a row without a photo (or out of the list) hides the card.
            const next = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-img]') : null;
            if (!next) hide();
          });
        });
        list.addEventListener('pointerleave', hide);
      });
    }
  });

  addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
