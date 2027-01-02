// Small, explicit regions shared by the two vehicle image cards. The callers
// choose the regions and their order; markup inside a changed region is replaced.
const vehicleMarkup = sections => sections.map(([, html]) => html).join('');

// True until the opening reports that it is closed, false when closed, null when unknown.
function vehicleOpenState(state) {
  const value = String(state ?? '').trim().toLowerCase();
  if (['on', 'open', 'opening', 'closing', 'ajar', 'unlocked'].includes(value)) return true;
  return ['off', 'closed', 'locked'].includes(value) ? false : null;
}

// True when unlocked, false when locked, null when unknown.
function vehicleUnlockedState(state) {
  const value = String(state ?? '').trim().toLowerCase();
  if (['on', 'unlocked', 'unlocking', 'open', 'opening'].includes(value)) return true;
  return ['off', 'locked', 'locking'].includes(value) ? false : null;
}

// True when the climate runs, false when off or idle, null when unknown.
function vehicleClimateState(entity) {
  const clean = value => String(value ?? '').trim().toLowerCase();
  const value = clean(entity?.state), action = clean(entity?.attributes?.hvac_action);
  if (['', 'unknown', 'unavailable', 'none', 'null'].includes(value)) return null;
  return !['off', 'idle', 'on_hold'].includes(value) && !['off', 'idle'].includes(action);
}

function updateVehicleSections(parent, sections, previous, end = null) {
  if (sections.every(([, html], i) => html === previous[i]?.[1])) return;
  let before = end;
  for (let i = sections.length - 1; i >= 0; i--) {
    const [selector, html] = sections[i];
    let node = parent.querySelector(':scope > ' + selector);
    if (html !== previous[i]?.[1]) {
      node?.remove();
      node = null;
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
  const key = active?.dataset.focusKey;
  update();
  // Keep any focus deliberately moved elsewhere during the update.
  if (!key || active.isConnected || root.activeElement) return;
  const doc = active.ownerDocument;
  if (doc.activeElement === doc.body || doc.activeElement === root.host) {
    const replacement = [...root.querySelectorAll('[data-focus-key]')].find(node => node.dataset.focusKey === key);
    replacement?.focus({ preventScroll: true });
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
    node.setAttribute('part', 'diagnostics last-reading');
    parent.append(node);
  }
  if (node.className !== className) node.className = className;
  if (node.textContent !== text) node.textContent = text;
  if (node.dataset.e !== entity) {
    if (entity) {
      node.dataset.e = entity;
      node.dataset.focusKey = 'last-reading';
      node.tabIndex = 0;
      node.setAttribute('role', 'button');
    } else if (node.hasAttribute('data-e')) {
      node.removeAttribute('data-e');
      node.removeAttribute('data-focus-key');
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

const vehiclePaintRetryDelays = [500, 1000];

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
      canvas: cached?.canvas, paint, reference, cached: Boolean(cached), failures: 0,
    };
    return this.current;
  }

  stop() {
    this.pending = null;
    if (this.retry !== undefined) clearTimeout(this.retry);
    this.retry = undefined;
  }

  resume(img) {
    if (this.current) this.current.failures = 0;
    return this.apply(img);
  }

  async apply(img) {
    const request = this.current;
    if (!img?.isConnected || !request?.paint) return;
    if (request.canvas) {
      if (img !== request.canvas) this.showCanvas(img, request);
      return;
    }
    if (request.cached || request.failures > vehiclePaintRetryDelays.length ||
        this.pending || this.retry !== undefined) return;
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
      if (this.pending === pending && img.isConnected) {
        const delay = vehiclePaintRetryDelays[request.failures++];
        if (delay === undefined) {
          console.warn('Vehicle colour unavailable', error);
        } else {
          const retry = setTimeout(() => {
            if (this.retry !== retry || this.current !== request) return;
            this.retry = undefined;
            return this.apply(img);
          }, delay);
          this.retry = retry;
        }
      }
    } finally {
      if (this.pending === pending) this.pending = null;
    }
  }

  showCanvas(node, request) {
    request.canvas.dataset.artwork = request.revision;
    request.canvas.setAttribute('aria-hidden', 'true');
    request.canvas.className = 'vehicle-image';
    request.canvas.setAttribute('part', 'vehicle-image');
    node.replaceWith(request.canvas);
  }
}
