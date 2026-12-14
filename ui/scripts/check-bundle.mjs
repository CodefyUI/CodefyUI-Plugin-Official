// Test the actual distribution, with no package resolution available to the ESM entry.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { waitFor } from '@testing-library/react';

const dir = new URL('../../frontend/', import.meta.url);
assert.deepEqual(await readdir(dir), ['index.js']);
const js = await readFile(new URL('index.js', dir));
const { window } = new JSDOM('<main></main>', { url: 'https://editor.invalid/' });
const { document } = window;
Object.assign(globalThis, { window, document });
try {
  const { default: activate } = await import(`data:text/javascript;base64,${js.toString('base64')}`);
  assert.equal(typeof activate, 'function');
  assert.match(document.head.textContent, /\.cdui-example/);
  const panel = document.querySelector('main');
  let renderer;
  const operations = [];
  activate({
    apiVersion: 5, pluginId: 'official-template',
    ui: {
      addFloatingWidget({ id }) { assert.equal(id, 'official-template-panel'); return panel; },
      toast() {},
    },
    graph: {
      getGraph: () => ({ nodes: [], edges: [] }), getNodeDefinitions: () => [],
      onGraphChanged: () => () => {},
      applyOperations(ops) { operations.push(...ops); return { results: [{ ok: true }] }; },
    },
    nodes: {
      registerRenderer(type, impl) { assert.equal(type, 'official-template:MovingAverage'); renderer = impl; },
    },
  });
  await waitFor(() => assert.ok(panel.querySelector('button')), { container: panel });
  panel.querySelector('button').click();
  assert.equal(operations[0].node_type, 'Linear');
  const body = document.createElement('section');
  renderer.mount(body, { node: { params: { window: 3 } } });
  await waitFor(() => assert.match(body.textContent, /window3/), { container: body });
  renderer.update(body, { node: { params: { window: 7 } } });
  await waitFor(() => assert.match(body.textContent, /window7/), { container: body });
  renderer.unmount(body);
  assert.equal(body.childElementCount, 0);
  console.log('Production plugin: panel, operation, stylesheet and renderer OK');
} finally {
  window.close();
}
