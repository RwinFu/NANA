import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('Nazanin keeps her photo gallery and the two birthday doorways are solid', async () => {
  const server = await createServer({
    configFile: 'vite.nazi.config.js',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { LAYOUT } = await server.ssrLoadModule('/src/world.js');
    const { isSolid } = await server.ssrLoadModule('/src/controls.js');
    const { edition, allMemories } = await server.ssrLoadModule('/src/nazi-content.js');
    assert.equal(edition.id, 'nazi');
    assert.equal(edition.likeness.her.faceLocks, true);
    assert.equal(allMemories.length, 27);
    assert.deepEqual(LAYOUT.privateRooms, []);
    assert.ok(LAYOUT.room);
    for (const side of [-1, 1]) assert.equal(isSolid(side * LAYOUT.hallHalfWidth, 0, -9), true);
    assert.equal(isSolid(-LAYOUT.hallHalfWidth, 0, -20), false);
  } finally {
    await server.close();
  }
});
