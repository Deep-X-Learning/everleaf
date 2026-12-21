import assert from 'node:assert/strict';
import { pdfLinks } from '../payload/fast/tinyleaf/static/js/pdf-links.js';
let finish,
  click,
  paint = 0,
  top;
const rect = { left: 0, top: 0, width: 600, height: 800 };
const canvas = {
  dataset: { scale: '1' },
  getBoundingClientRect: () => ({ ...rect, top: 900 }),
  paint() {
    paint++;
  },
};
const view = {
  width: 600,
  height: 800,
  convertToViewportRectangle: (r) => r,
  convertToViewportPoint: (x, y) => [x, 800 - y],
};
const doc = {
  getDestinations: async () => ({ 'cite.a': [{ num: 20 }, { name: 'XYZ' }, 64, 400] }),
};
const pages = [
  { ref: { num: 10 }, getAnnotations: () => new Promise((resolve) => (finish = resolve)) },
  { ref: { num: 20 }, view: [0, 0, 600, 800], getViewport: () => view },
];
const source = {
  isConnected: true,
  getBoundingClientRect: () => rect,
  addEventListener: (kind, fn) => (click = fn),
  removeEventListener: () => {},
  append(items) {
    this.items = items;
  },
  querySelectorAll() {
    return this.items;
  },
};
const target = { querySelector: () => canvas, append() {} };
const pane = {
  children: [source, target],
  clientWidth: 600,
  clientHeight: 500,
  scrollTop: 0,
  scrollLeft: 0,
  getBoundingClientRect: () => rect,
  scrollTo: (pos) => (top = pos.top),
  focus() {},
  querySelector: () => null,
};
globalThis.window = { getSelection: () => ({ isCollapsed: true }) };
globalThis.document = {
  getElementById: () => ({}),
  createDocumentFragment: () =>
    Object.assign([], {
      append(a) {
        this.push(a);
      },
    }),
  createElement: () => ({
    style: {},
    dataset: {},
    setAttribute() {},
    getBoundingClientRect: () => ({ left: 60, right: 90, top: 60, bottom: 80 }),
    click() {
      this.onclick({ preventDefault() {} });
    },
    remove() {},
  }),
};
const links = pdfLinks(
  doc,
  pages,
  pane,
  () => true,
  () => assert.fail('destination'),
);
links.watch(pages[0], view, source);
const pending = click({ detail: 1, clientX: 74, clientY: 65 });
assert.equal(paint, 0);
finish([{ subtype: 'Link', rect: [60, 60, 90, 80], dest: 'cite.a' }]);
await pending;
assert.equal(paint, 1);
assert.equal(top, 1160);
console.log('PASS click before annotations loaded');
