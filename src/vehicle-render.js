// Small, explicit regions shared by the two vehicle image cards. The callers
// choose the regions and their order; markup inside a changed region is replaced.
const vehicleMarkup = sections => sections.map(([, html]) => html).join('');

function updateVehicleSections(parent, sections, previous, end = null) {
  if (sections.every(([, html], i) => html === previous[i]?.[1])) return;
  let before = end;
  for (let i = sections.length - 1; i >= 0; i--) {
    const [selector, html] = sections[i];
    let node = parent.querySelector(':scope > ' + selector);
    if (html !== previous[i]?.[1]) {
      node?.remove();
      if (html) {
        if (before) before.insertAdjacentHTML('beforebegin', html);
        else parent.insertAdjacentHTML('beforeend', html);
        node = parent.querySelector(':scope > ' + selector);
      }
    }
    if (node) before = node;
  }
}

function preserveVehicleFocus(root, update) {
  const active = root.activeElement;
  const selector = '[data-e],[data-toggle]';
  const entity = active?.dataset.e ?? active?.dataset.toggle;
  const matches = () => [...root.querySelectorAll(selector)].filter(node =>
    node.localName === active.localName &&
    node.dataset.e === active.dataset.e && node.dataset.toggle === active.dataset.toggle);
  const index = entity ? matches().indexOf(active) : -1;
  update();
  // Only restore focus that a removal in this card lost. A dialog or another
  // control that took focus during the update must keep it.
  if (index < 0 || active.isConnected || root.activeElement) return;
  const doc = active.ownerDocument;
  if (doc.activeElement === doc.body || doc.activeElement === root.host) {
    matches()[index]?.focus({ preventScroll: true });
  }
}

function vehicleReading(raw, staleMinutes, now) {
  const date = Date.parse(raw);
  const age = Number.isFinite(date) ? Math.max(0, now - date) : null;
  const staleAt = age !== null && staleMinutes > 0 ? Math.floor(date + staleMinutes * 60000) + 1 : Infinity;
  const stale = now >= staleAt;
  const unit = age < 60000 ? 1000 : 60000;
  return {
    stale,
    text: (stale ? 'Data May Be Stale · ' : '') + (age === null ? 'Last Reading Unknown' :
      'Last Reading ' + Math.floor(age / unit) + (unit === 1000 ? ' s' : ' min') + ' Ago'),
    nextAge: age === null ? Infinity : date + (Math.floor(age / unit) + 1) * unit,
    nextStale: stale ? Infinity : staleAt,
  };
}

function updateVehicleDiagnostic(parent, visible, text, className, entity) {
  if (!parent) return;
  let node = parent.querySelector(':scope > .diag');
  if (!visible) {
    node?.remove();
    return;
  }
  if (!node) {
    node = parent.ownerDocument.createElement('div');
    node.className = className;
    parent.append(node);
  }
  if (node.className !== className) node.className = className;
  if (node.textContent !== text) node.textContent = text;
  if (node.dataset.e !== entity) {
    if (entity) {
      node.dataset.e = entity;
      node.tabIndex = 0;
      node.setAttribute('role', 'button');
    } else if (node.hasAttribute('data-e')) {
      node.removeAttribute('data-e');
      node.removeAttribute('tabindex');
      node.removeAttribute('role');
    }
  }
}

class VehicleUpdateTimer {
  schedule(card, due, now) {
    if (!card.isConnected || !Number.isFinite(due)) {
      this.stop();
      return;
    }
    if (due === this.due) return;
    this.stop();
    this.due = due;
    this.id = setTimeout(() => {
      this.due = null;
      this.id = undefined;
      if (card.isConnected) card.updateTime();
    }, Math.min(2147483647, Math.max(1, due - now)));
  }

  stop() {
    clearTimeout(this.id);
    this.id = undefined;
    this.due = null;
  }
}

// The Condition Card caches two encoded results. The Vehicle Card reuses its
// painted display canvas directly, avoiding PNG encoding and another decode.
// Neither retains a decoded source or a paint reference image.
class VehicleArtwork {
  cache = [];
  revision = 0;

  constructor({ displayCanvas = false } = {}) {
    this.displayCanvas = displayCanvas;
  }

  select(source, keys, paint, reference) {
    const matches = entry => entry.source === source && keys.length === entry.keys.length &&
      keys.every((value, i) => value === entry.keys[i]);
    if (this.current && matches(this.current)) return this.current;
    this.stop();
    const index = this.cache.findIndex(matches);
    const cached = index < 0 ? null : this.cache.splice(index, 1)[0];
    if (cached) this.cache.unshift(cached);
    this.current = {
      source, keys, revision: ++this.revision, url: cached?.url ?? source,
      canvas: cached?.canvas, paint, reference, cached: Boolean(cached),
    };
    return this.current;
  }

  stop() {
    this.pending = null;
  }

  async apply(img) {
    const request = this.current;
    if (!img?.isConnected || !request?.paint) return;
    if (request.canvas) {
      if (img !== request.canvas) this.showCanvas(img, request);
      return;
    }
    if (request.cached || request.failed || this.pending) return;
    const pending = this.pending = {};
    try {
      const reference = request.reference && new Image();
      if (reference) reference.src = request.reference;
      await Promise.all([img.decode(), reference?.decode()]);
      if (this.pending !== pending || !img.isConnected) return;
      const canvas = request.paint(img, reference);
      if (this.displayCanvas) {
        request.canvas = canvas;
        this.showCanvas(img, request);
      } else {
        const url = canvas.toDataURL();
        this.cache.unshift({ source: request.source, keys: request.keys, url });
        img.src = url;
      }
      if (this.displayCanvas) this.cache = [{ source: request.source, keys: request.keys, canvas }];
      else if (this.cache.length > 2) this.cache.pop();
      request.cached = true;
    } catch (error) {
      if (this.pending === pending) {
        request.failed = true;
        console.warn('Vehicle colour unavailable', error);
      }
    } finally {
      if (this.pending === pending) this.stop();
    }
  }

  showCanvas(node, request) {
    request.canvas.dataset.artwork = request.revision;
    request.canvas.setAttribute('aria-hidden', 'true');
    node.replaceWith(request.canvas);
  }
}
