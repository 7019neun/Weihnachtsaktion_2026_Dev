/* The travel map: an overlay with a drawn map and one pin per place. Choosing a pin travels there.
   The class knows nothing about the story; what the places are, what is done and what travelling means
   comes in through the options (see src/game/travel-map.js for the game's one instance).

     const map = new TravelMap({ ...elements, places, drawArt, travel, ... });
     map.build();         // once, after the DOM is ready: draws the map and creates the pins
     map.open();          // show it (does nothing while another overlay is open or a fade runs)
     map.openIn(1.8);     // show it in 1.8 s (waits while the game is busy, see tick)
     map.tick(dt);        // per frame in every scene that may open the map later
     map.close();
     map.goTo('church');  // close it and travel
*/
const NOOP = () => {};

export class TravelMap {
  /**
   * @param {object} o
   * @param {{ root, canvas, body, go, close, counter, hint }} o.el  the overlay's elements (#mapov, #mapcv, #mapbody, …)
   * @param {() => Array<{ k, n, s, x, y, ic }>} o.places   key, name and subtitle ({ en, de }), position on the canvas, icon
   * @param {(g: CanvasRenderingContext2D, W: number, H: number, places: object[]) => void} o.drawArt  the map picture
   * @param {(k: string) => void} o.travel        what choosing a place does
   * @param {(k: string) => boolean} [o.isDone]   the place is done (pin gets a tick)
   * @param {(k: string) => boolean} [o.isHere]   the player is at this place now
   * @param {() => boolean} [o.canOpen]           false: open() does nothing
   * @param {() => boolean} [o.available]         false: a pending openIn() is dropped
   * @param {() => boolean} [o.busy]              true: a pending openIn() waits a little longer
   * @param {() => string} [o.counterText]        text of the counter in the header
   * @param {() => string} [o.hintText]           text below the map
   * @param {(k: string|null) => string} [o.goText]  label of the go button for the selected place
   * @param {(o: object) => string} [o.label]     turns a { en, de } text into the current language
   * @param {(ic: string) => Element} [o.icon]     the little picture on a pin
   * @param {() => void} [o.onOpen]               the overlay opened (register it as the open overlay, …)
   * @param {() => void} [o.onClose]              the overlay closed
   * @param {(el: Element) => void} [o.focus]     move the keyboard focus
   */
  constructor(o) {
    this.o = { isDone: () => false, isHere: () => false, canOpen: () => true, available: () => true, busy: () => false,
      counterText: () => '', hintText: () => '', goText: k => k || '', label: t => t, icon: () => document.createElement('span'), onOpen: NOOP, onClose: NOOP, focus: el => el.focus(), ...o };
    this.el = o.el;
    this.W = this.el.canvas.width; this.H = this.el.canvas.height;
    this.selected = null; // the place the go button (ENTER) travels to
    this.openT = 0;       // > 0: seconds until openIn() opens the map
    this.el.close.addEventListener('click', () => this.close());
    this.el.root.addEventListener('click', e => { if (e.target === this.el.root) this.close(); }); // a tap on the dark area around the map closes it
    this.el.go.addEventListener('click', () => { if (this.selected) this.goTo(this.selected); });
  }

  get isOpen() { return !this.el.root.hidden; }

  /* the picture and the pins (once) */
  build() {
    const g = this.el.canvas.getContext('2d'); g.imageSmoothingEnabled = false;
    this.o.drawArt(g, this.W, this.H, this.o.places());
    this.buildPins();
  }
  buildPins() {
    const body = this.el.body; body.querySelectorAll('.pin').forEach(e => e.remove());
    this.o.places().forEach(pl => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pin'; b.dataset.k = pl.k;
      b.style.left = (pl.x / this.W * 100) + '%'; b.style.top = (pl.y / this.H * 100) + '%';
      const pb = document.createElement('span'); pb.className = 'pb'; pb.appendChild(this.o.icon(pl.ic));
      const l = document.createElement('span'); l.className = 'pl'; const s = document.createElement('span'); s.className = 'ps';
      b.append(pb, l, s); b.addEventListener('click', () => this.goTo(pl.k)); body.appendChild(b);
      b.addEventListener('pointerdown', () => { this.select(pl.k); try { b.focus({ preventScroll: true }); } catch (e) {} });
      b.addEventListener('focus', () => this.select(pl.k));
    });
  }
  pins() { return this.el.body.querySelectorAll('.pin'); }

  /* the go button travels to the selected place (a tap or focus on a pin selects it) */
  select(k) {
    this.selected = k; this.pins().forEach(b => b.classList.toggle('sel', b.dataset.k === k));
    const pl = this.o.places().find(x => x.k === k);
    this.el.go.disabled = !pl; this.el.go.textContent = this.o.goText(pl ? k : null);
  }

  /* texts and marks (language, places done, where the player is) */
  refresh() {
    const L = this.o.label;
    this.el.counter.textContent = this.o.counterText();
    this.pins().forEach(b => {
      const pl = this.o.places().find(x => x.k === b.dataset.k), done = this.o.isDone(pl.k);
      b.querySelector('.pl').textContent = L(pl.n); b.querySelector('.ps').textContent = L(pl.s);
      b.classList.toggle('done', done); b.classList.toggle('here', this.o.isHere(pl.k));
      b.setAttribute('aria-label', L(pl.n) + ', ' + L(pl.s) + (done ? ', ✓' : ''));
    });
    this.el.hint.textContent = this.o.hintText();
  }

  open() {
    if (!this.o.canOpen()) return;
    this.refresh(); this.el.root.hidden = false; this.o.onOpen();
    const first = this.el.body.querySelector('.pin:not(.done)'); // the first place still to do
    this.select(first ? first.dataset.k : null);
    this.o.focus(first || this.el.close);
  }
  close() { this.el.root.hidden = true; this.o.onClose(); }
  toggle() { if (this.isOpen) this.close(); else this.open(); }
  goTo(k) { this.close(); this.o.travel(k); }

  /* opening later: after a recording the map comes up by itself */
  openIn(sec) { this.openT = sec; }
  cancelOpen() { this.openT = 0; }
  tick(dt) {
    if (this.openT <= 0) return;
    this.openT -= dt; if (this.openT > 0) return;
    if (!this.o.available()) this.openT = 0;
    else if (this.o.busy()) this.openT = 0.3;
    else { this.openT = 0; this.open(); }
  }
}
