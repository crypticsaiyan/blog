(function () {
  var images = document.querySelectorAll('main img');
  if (!images.length) return;

  var MAX_SCALE = 6;
  var CLICK_SCALE = 2.5;
  var DRAG_THRESHOLD = 5;

  var overlay = document.createElement('div');
  overlay.className = 'zoom-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Image viewer');
  overlay.innerHTML =
    '<button class="zoom-close" type="button" aria-label="Close image">&times;</button>' +
    '<img class="zoom-image" alt="">';
  document.body.appendChild(overlay);

  var zoomImg = overlay.querySelector('.zoom-image');
  var closeBtn = overlay.querySelector('.zoom-close');

  var scale = 1;
  var tx = 0;
  var ty = 0;
  var isOpen = false;
  var lastFocus = null;

  // active pointers, for drag and pinch
  var pointers = new Map();
  var dragStart = null;
  var pinchStart = null;
  var moved = false;

  function render(animate) {
    zoomImg.classList.toggle('no-anim', !animate);
    zoomImg.style.transform = 'translate(' + tx + 'px, ' + ty + 'px) scale(' + scale + ')';
    overlay.classList.toggle('zoomed', scale > 1);
  }

  // keep the image from being dragged fully off screen
  function clamp() {
    var w = zoomImg.offsetWidth * scale;
    var h = zoomImg.offsetHeight * scale;
    var maxX = Math.max(0, (w - window.innerWidth) / 2);
    var maxY = Math.max(0, (h - window.innerHeight) / 2);
    tx = Math.min(maxX, Math.max(-maxX, tx));
    ty = Math.min(maxY, Math.max(-maxY, ty));
  }

  // zoom so the point under (clientX, clientY) stays fixed
  function zoomAt(newScale, clientX, clientY, animate) {
    newScale = Math.min(MAX_SCALE, Math.max(1, newScale));
    var px = clientX - window.innerWidth / 2;
    var py = clientY - window.innerHeight / 2;
    var ratio = newScale / scale;
    tx = px - (px - tx) * ratio;
    ty = py - (py - ty) * ratio;
    scale = newScale;
    if (scale === 1) {
      tx = 0;
      ty = 0;
    }
    clamp();
    render(animate);
  }

  function open(img) {
    lastFocus = document.activeElement;
    zoomImg.src = img.currentSrc || img.src;
    zoomImg.alt = img.alt || '';
    scale = 1;
    tx = 0;
    ty = 0;
    render(false);
    isOpen = true;
    overlay.classList.add('open');
    closeBtn.focus({ preventScroll: true });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    pointers.clear();
    overlay.classList.remove('open', 'zoomed');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  images.forEach(function (img) {
    // leave linked images alone, the link should win
    if (img.closest('a')) return;
    img.classList.add('zoomable');
    img.setAttribute('data-hoverable', 'true');
    img.setAttribute('tabindex', '0');
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', 'Zoom image' + (img.alt ? ': ' + img.alt : ''));
    img.addEventListener('click', function () { open(img); });
    img.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open(img);
      }
    });
  });

  closeBtn.addEventListener('click', function (event) {
    event.stopPropagation();
    close();
  });

  overlay.addEventListener('wheel', function (event) {
    event.preventDefault();
    var factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0025));
    zoomAt(scale * factor, event.clientX, event.clientY, false);
  }, { passive: false });

  overlay.addEventListener('pointerdown', function (event) {
    if (event.target === closeBtn) return;
    overlay.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    moved = false;

    if (pointers.size === 1) {
      dragStart = { x: event.clientX, y: event.clientY, tx: tx, ty: ty };
      pinchStart = null;
    } else if (pointers.size === 2) {
      var pts = Array.from(pointers.values());
      pinchStart = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        scale: scale
      };
      dragStart = null;
    }
  });

  overlay.addEventListener('pointermove', function (event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pinchStart && pointers.size === 2) {
      var pts = Array.from(pointers.values());
      var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      var cx = (pts[0].x + pts[1].x) / 2;
      var cy = (pts[0].y + pts[1].y) / 2;
      moved = true;
      zoomAt(pinchStart.scale * (dist / pinchStart.dist), cx, cy, false);
      return;
    }

    if (dragStart) {
      var dx = event.clientX - dragStart.x;
      var dy = event.clientY - dragStart.y;
      if (!moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      moved = true;
      if (scale > 1) {
        overlay.classList.add('dragging');
        tx = dragStart.tx + dx;
        ty = dragStart.ty + dy;
        clamp();
        render(false);
      }
    }
  });

  function endPointer(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    overlay.classList.remove('dragging');

    if (pointers.size === 1) {
      // pinch ended with one finger left: continue as a drag from here
      var p = Array.from(pointers.values())[0];
      dragStart = { x: p.x, y: p.y, tx: tx, ty: ty };
      pinchStart = null;
      return;
    }
    if (pointers.size > 0) return;

    var wasClick = !moved && event.type === 'pointerup';
    dragStart = null;
    pinchStart = null;
    if (!wasClick) return;

    if (event.target === zoomImg) {
      // click image: zoom in at that point, or back out if already zoomed
      if (scale > 1) zoomAt(1, event.clientX, event.clientY, true);
      else zoomAt(CLICK_SCALE, event.clientX, event.clientY, true);
    } else {
      close();
    }
  }

  overlay.addEventListener('pointerup', endPointer);
  overlay.addEventListener('pointercancel', endPointer);

  // capture phase so j/k/g scrolling in scroll-nav.js does not fire underneath
  window.addEventListener('keydown', function (event) {
    if (!isOpen) return;
    var cx = window.innerWidth / 2;
    var cy = window.innerHeight / 2;

    if (event.key === 'Escape') {
      close();
    } else if (event.key === '+' || event.key === '=') {
      zoomAt(scale * 1.5, cx, cy, true);
    } else if (event.key === '-' || event.key === '_') {
      zoomAt(scale / 1.5, cx, cy, true);
    } else if (event.key === '0') {
      zoomAt(1, cx, cy, true);
    } else if (event.key === 'Tab') {
      // only one focusable control inside the dialog
      event.preventDefault();
      closeBtn.focus();
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (document.activeElement === closeBtn) return;
      event.preventDefault();
    } else {
      event.preventDefault();
    }
    event.stopImmediatePropagation();
  }, true);

  window.addEventListener('keyup', function (event) {
    if (isOpen) event.stopImmediatePropagation();
  }, true);

  window.addEventListener('resize', function () {
    if (!isOpen) return;
    clamp();
    render(false);
  });
})();
