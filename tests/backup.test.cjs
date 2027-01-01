const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = readFileSync(path.join(__dirname, '..', 'backup.js'), 'utf8');

for (const op of ['write', 'remove']) {
  test('undo reports a failed ' + op + ' and keeps the snapshot for retry', () => {
    const data = new Map(); let deny = false;
    const key = 'talentmap_diary';
    if (op === 'write') data.set(key, 'before');
    const storage = {
      getItem(k) { return data.has(k) ? data.get(k) : null; },
      setItem(k, v) { if (deny && k === key) throw Error('write refused'); data.set(k,v); },
      removeItem(k) { if (deny && k === key) throw Error('remove refused'); data.delete(k); }
    };
    const ctx = { window: {}, localStorage: storage };
    vm.runInNewContext(source, ctx);
    const backup = ctx.window.TMBackup;
    backup.apply([{key, value: 'new'}]);
    deny = true;
    assert.throws(() => backup.restore(), e => e.code === 'storage');
    assert.equal(data.get(key), 'new');
    assert.equal(backup.snapshotInfo().keys, 1);
    deny = false;
    assert.equal(backup.restore().restored, 1);
    assert.equal(storage.getItem(key), op === 'write' ? 'before' : null);
  });
}
