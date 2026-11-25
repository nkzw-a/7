import { writeFileSync } from 'node:fs';

export const WIDTH = 760;
const KINDS = { '': 'bx', ink: 'bx-ink', ok: 'bx-ok', ng: 'bx-ng', off: 'bx-off' };
const TEXT = { '': '', ink: ' c-ink', ok: ' c-ok', ng: ' c-ng', off: ' c-mu' };
const LINE = { '': 'ar', ink: 'ar-ink', ok: 'ar-ok', ng: 'ar-ng', off: 'ar' };
const HEAD = { '': 'hd', ink: 'hd-ink', ok: 'hd-ok', ng: 'hd-ng', off: 'hd' };
const PAD = 16;

const up4 = (n) => Math.ceil(n / 4) * 4;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function textWidth(s, size, mono = false) {
  let w = 0;
  for (const ch of String(s)) w += /[　-鿿＀-￯]/.test(ch) ? size : size * (mono ? 0.62 : 0.58);
  return Math.ceil(w);
}

export class Figure {
  constructor(id, { title, height, width = WIDTH }) {
    if (!title) throw new Error(`${id}: a figure needs a title (one sentence of what it shows)`);
    if (!(height > 0)) throw new Error(`${id}: a figure needs a height (the viewBox height in px)`);
    Object.assign(this, { id, title, height, width, lines: [], shapes: [], taken: [] });
  }

  #fit(what, x, y, w, h) {
    if (x < 0 || y < 0 || x + w > this.width || y + h > this.height)
      throw new Error(`${this.id}: ${what} at (${x},${y}) ${w}x${h} leaves the ${this.width}x${this.height} viewBox`);
  }

  #take(what, x, y, w, h) {
    this.#fit(what, x, y, w, h);
    const hit = this.taken.find((t) => x < t.x + t.w && t.x < x + w && y < t.y + t.h && t.y < y + h);
    if (hit) throw new Error(`${this.id}: ${what} overlaps ${hit.what}; move one of them`);
    this.taken.push({ what, x, y, w, h });
  }

  #need(what, text, size, mono, w) {
    const need = textWidth(text, size, mono) + PAD * 2;
    if (w !== undefined && need > w) throw new Error(`${this.id}: ${what} "${text}" needs ${need}px but the box is ${w}px`);
    return up4(need);
  }

  box({ x, y, title, sub, kind = '', w, h }) {
    const width = w ?? Math.max(this.#need('box', title, 14, false), sub ? this.#need('box', sub, 12, false) : 0);
    if (w !== undefined) {
      this.#need('box', title, 14, false, w);
      if (sub) this.#need('box', sub, 12, false, w);
    }
    const height = h ?? (sub ? 56 : 40);
    this.#take(`box "${title}"`, x, y, width, height);
    const cx = x + width / 2;
    const t = sub
      ? `<text x="${cx}" y="${y + height / 2 - 4}" text-anchor="middle" class="t${TEXT[kind]}">${esc(title)}</text>\n<text x="${cx}" y="${y + height / 2 + 14}" text-anchor="middle" class="ts">${esc(sub)}</text>`
      : `<text x="${cx}" y="${y + height / 2 + 5}" text-anchor="middle" class="t${TEXT[kind]}">${esc(title)}</text>`;
    this.shapes.push(`<g>\n<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="6" class="${KINDS[kind]}"/>\n${t}\n</g>`);
    return { x, y, w: width, h: height, cx, cy: y + height / 2, right: x + width, bottom: y + height };
  }

  chip({ x, y, text, kind = '', w }) {
    const width = w ?? this.#need('chip', text, 12, true);
    if (w !== undefined) this.#need('chip', text, 12, true, w);
    this.#take(`chip "${text}"`, x, y, width, 28);
    this.shapes.push(`<g>\n<rect x="${x}" y="${y}" width="${width}" height="28" rx="14" class="${KINDS[kind]}"/>\n<text x="${x + width / 2}" y="${y + 18}" text-anchor="middle" class="tm${TEXT[kind]}">${esc(text)}</text>\n</g>`);
    return { x, y, w: width, h: 28, cx: x + width / 2, cy: y + 14, right: x + width, bottom: y + 28 };
  }

  frame({ x, y, w, h, title, kind = 'ink' }) {
    this.#fit(`frame "${title}"`, x, y, w, h);
    this.shapes.unshift(`<g>\n<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" class="${KINDS[kind]}"/>\n<text x="${x + 16}" y="${y + 24}" class="t${TEXT[kind]}">${esc(title)}</text>\n</g>`);
    this.#take(`frame title "${title}"`, x + 16, y + 10, textWidth(title, 14, false), 18);
    return { x, y, w, h, inner: { x: x + 16, y: y + 40 }, right: x + w, bottom: y + h };
  }

  lane({ x, y, text, kind = '' }) {
    this.#take(`lane "${text}"`, x, y - 12, textWidth(text, 12, true), 16);
    this.shapes.push(`<text x="${x}" y="${y}" class="lane${TEXT[kind] || ' c-mu'}">${esc(text)}</text>`);
  }

  text({ x, y, text, cls = 'ts', anchor = 'start' }) {
    const size = /\bt\b/.test(cls) ? 14 : 12;
    const w = textWidth(text, size, /\btm\b/.test(cls));
    this.#take(`text "${text}"`, anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x, y - size, w, size + 4);
    this.shapes.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${esc(text)}</text>`);
  }

  rule({ x1, y1, x2, y2 }) {
    this.shapes.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="div"/>`);
  }

  arrow(points, { kind = '', label } = {}) {
    for (const [x, y] of points) this.#fit('arrow point', x, y, 0, 0);
    const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
    this.lines.push(`<path d="${d}" class="${LINE[kind]}" marker-end="url(#@ID@-m${kind || 'mu'})"/>`);
    if (!label) return;
    const segLen = (i) => Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
    let best = 0;
    for (let i = 1; i < points.length - 1; i++) if (segLen(i) > segLen(best)) best = i;
    const [[ax, ay], [bx, by]] = [points[best], points[best + 1]];
    const mx = Math.round((ax + bx) / 2);
    const my = Math.round((ay + by) / 2);
    const w = textWidth(label, 12, false) + 8;
    const ly = ay === by ? my - 8 : my;
    this.#take(`arrow label "${label}"`, mx - w / 2, ly - 12, w, 16);
    this.lines.push(`<rect x="${mx - w / 2}" y="${ly - 12}" width="${w}" height="16" class="mask"/>\n<text x="${mx}" y="${ly}" text-anchor="middle" class="ts${TEXT[kind]}">${esc(label)}</text>`);
  }

  matrix({ x, y, cols, rows, headW = 160, colW = 120, rowH = 36 }) {
    cols.forEach((c, i) => this.text({ x: x + headW + i * colW + colW / 2, y: y + 16, text: c, cls: 't', anchor: 'middle' }));
    rows.forEach((r, j) => {
      const ry = y + 28 + j * (rowH + 8);
      this.text({ x, y: ry + rowH / 2 + 5, text: r.head, cls: 'tm' });
      r.cells.forEach((cell, i) => {
        const { text, kind = '' } = typeof cell === 'string' ? { text: cell } : cell;
        const cx = x + headW + i * colW + 4;
        this.#need('cell', text, 12, false, colW - 8);
        this.#take(`cell "${text}"`, cx, ry, colW - 8, rowH);
        this.shapes.push(`<g>\n<rect x="${cx}" y="${ry}" width="${colW - 8}" height="${rowH}" rx="6" class="${KINDS[kind]}"/>\n<text x="${cx + (colW - 8) / 2}" y="${ry + rowH / 2 + 5}" text-anchor="middle" class="ts${TEXT[kind]}">${esc(text)}</text>\n</g>`);
      });
    });
    return { bottom: y + 28 + rows.length * (rowH + 8) };
  }

  svg(prefix = this.id) {
    const marker = (k) => `<marker id="${prefix}-m${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="${HEAD[k === 'mu' ? '' : k]}"/></marker>`;
    return [
      `<svg viewBox="0 0 ${this.width} ${this.height}" role="img" aria-labelledby="${prefix}-t">`,
      `<title id="${prefix}-t">${esc(this.title)}</title>`,
      `<defs>${['mu', 'ink', 'ok', 'ng'].map(marker).join('')}</defs>`,
      ...this.lines.map((l) => l.replaceAll('@ID@', prefix)),
      ...this.shapes,
      '</svg>',
    ].join('\n');
  }
}

export function writeFigure(path, figures) {
  const svgs = figures.map((f, i) => f.svg(figures.length > 1 ? `${f.id}-${i + 1}` : f.id));
  writeFileSync(path, `${svgs.join('\n')}\n`);
}
