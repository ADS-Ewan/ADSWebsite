(function () {
  var motion = document.documentElement.classList.contains('motion');

  // 1. Scroll animations: each [data-animate] section plays once when it first comes into view.
  if (motion) {
    var animObserver = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });
    document.querySelectorAll('[data-animate]').forEach(function (el) { animObserver.observe(el); });
  }

  // 2. Nav: fill in the button for the section currently in the middle of the screen.
  if ('IntersectionObserver' in window) {
    var links = {};
    document.querySelectorAll('.nav-link[data-section]').forEach(function (a) {
      links[a.getAttribute('data-section')] = a;
    });
    var navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var link = links[entry.target.id];
        if (link) link.classList.toggle('is-current', entry.isIntersecting);
      });
    }, { rootMargin: '-50% 0px -50% 0px' });
    Object.keys(links).forEach(function (id) {
      var section = document.getElementById(id);
      if (section) navObserver.observe(section);
    });
  }

  // 3. Local testing only: when the site is opened as a file (double-clicking index.html),
  //    folder links like "services/piloting/" need "index.html" added to open the page.
  //    Has no effect on the live site.
  if (location.protocol === 'file:') {
    document.querySelectorAll('a[href]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (/^(https?:|mailto:|#)/.test(href)) return;
      var hash = href.indexOf('#') > -1 ? href.slice(href.indexOf('#')) : '';
      var path = hash ? href.slice(0, href.indexOf('#')) : href;
      if (/\/$/.test(path)) a.setAttribute('href', path + 'index.html' + hash);
    });
  }
})();

/* My Network logo carousel: auto-scroll, pause on hover, drag/flick, and slide a hovered logo
   clear of the faded edges. Moves both copies of the list together with the --x variable.
   Does nothing for visitors with reduced motion turned on (the CSS shows a still row instead). */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var SPEED = 40;        // auto-scroll, pixels per second
  var EDGE = 0.1;        // a hovered logo is kept this far (share of the width) from each edge
  var FRICTION = 3.5;    // how quickly a flick slows down

  document.querySelectorAll('.network-carousel').forEach(function (box) {
    var first = box.querySelector('.network');
    var x = 0, setWidth = 0, last = 0;
    var hovering = false, keyFocus = false;
    var drag = null, velocity = 0, target = null, suppressClick = false;

    function measure() { setWidth = first.offsetWidth; }
    measure();
    window.addEventListener('resize', measure);
    box.querySelectorAll('img').forEach(function (img) {
      if (!img.complete) img.addEventListener('load', measure);
    });

    function wrap() {
      if (!setWidth) return;
      while (x <= -setWidth) { x += setWidth; if (target !== null) target += setWidth; }
      while (x > 0) { x -= setWidth; if (target !== null) target -= setWidth; }
    }

    function frame(now) {
      var dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!drag) {
        if (target !== null) {
          x += (target - x) * Math.min(1, dt * 8);
          if (Math.abs(target - x) < 0.5) { x = target; target = null; }
        } else if (Math.abs(velocity) > 5) {
          x += velocity * dt;
          velocity *= Math.exp(-FRICTION * dt);
        } else {
          velocity = 0;
          if (!hovering && !keyFocus) x -= SPEED * dt;
        }
      }
      wrap();
      box.style.setProperty('--x', x.toFixed(2) + 'px');
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(function (now) { last = now; requestAnimationFrame(frame); });

    // Coming back with the browser's Back button: start moving again straight away
    window.addEventListener('pageshow', function () {
      hovering = box.matches(':hover');
      setActive(null);
      keyFocus = false; drag = null; target = null; velocity = 0;
      box.classList.remove('is-dragging');
    });

    // Pause while the mouse is over the banner
    box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hovering = true; });
    box.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hovering = false; });

    // Pause for keyboard users tabbing through the logos (not after a mouse click)
    box.addEventListener('focusin', function (e) { keyFocus = e.target.matches(':focus-visible'); if (keyFocus) bringIntoView(e.target.closest('li')); });
    box.addEventListener('focusout', function () { keyFocus = false; });

    // Slide a hovered logo clear of the faded edges
    function bringIntoView(li) {
      if (!li) return;
      var b = box.getBoundingClientRect(), r = li.getBoundingClientRect();
      var margin = b.width * EDGE, base = target !== null ? target : x;
      if (r.left < b.left + margin) target = base + (b.left + margin - r.left);
      else if (r.right > b.right - margin) target = base - (r.right - (b.right - margin));
    }
    // Only when the mouse itself moves onto a new logo, not when logos slide under a still cursor
    var lastMX = null, lastMY = null, hoverLi = null;
    box.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || drag) return;
      if (e.clientX === lastMX && e.clientY === lastMY) return;
      lastMX = e.clientX; lastMY = e.clientY;
      var li = e.target.closest && e.target.closest('li');
      if (li && li !== hoverLi) { setActive(li); velocity = 0; bringIntoView(li); }
    });
    box.addEventListener('pointerleave', function () { setActive(null); lastMX = lastMY = null; });
    // Highlight stays on the chosen logo even if it slides out from under the cursor
    function setActive(li) {
      if (hoverLi) hoverLi.classList.remove('is-active');
      hoverLi = li;
      if (li) li.classList.add('is-active');
      box.classList.toggle('has-active', !!li);
    }

    // Drag and flick
    box.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      drag = { startX: e.clientX, startPos: x, lastX: e.clientX, lastT: e.timeStamp, moved: false, id: e.pointerId };
      target = null; velocity = 0;
    });
    box.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.startX;
      if (!drag.moved && Math.abs(dx) > 5) {
        drag.moved = true;
        box.classList.add('is-dragging');
        try { box.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
      if (!drag.moved) return;
      var dt = (e.timeStamp - drag.lastT) / 1000;
      if (dt > 0) velocity = 0.8 * ((e.clientX - drag.lastX) / dt) + 0.2 * velocity;
      drag.lastX = e.clientX; drag.lastT = e.timeStamp;
      x = drag.startPos + dx;
      wrap();
      drag.startPos = x - dx;
    });
    function endDrag(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      if (drag.moved) {
        suppressClick = true;
        setTimeout(function () { suppressClick = false; }, 0);   // only swallow the click that ends this drag
        if (e && e.timeStamp - drag.lastT > 80) velocity = 0;   // held still before letting go: no flick
      } else {
        velocity = 0;
      }
      drag = null;
      box.classList.remove('is-dragging');
    }
    box.addEventListener('pointerup', endDrag);
    box.addEventListener('pointercancel', endDrag);
    box.addEventListener('lostpointercapture', endDrag);
    // A drag shouldn't open the logo's website
    box.addEventListener('click', function (e) {
      if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; }
    }, true);
    box.addEventListener('dragstart', function (e) { e.preventDefault(); });
  });
})();
