import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { loadSharedProps, publishSharedProps } from './shared-props.js?v=20261130';

const token = 'github_pat_test_not_a_real_token';
const png = new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+i7ZsAAAAASUVORK5CYII=', 'base64')], { type: 'image/png' });
const prop = { id: 'sprite', s: 1, h: 2, width: 2, blob: png };
const root = '/repos/FengZiqian0206/NaiLong';
const manifestPath = 'game/assets/shared-props.json';
const hash = value => createHash('sha1').update(value).digest('hex');

function mockRepository(context, layout = { version: 1, revision: 'initial', props: [] }) {
  let head = '1'.repeat(40), stagedTree, stagedCommit;
  const blobs = new Map();
  const files = new Map();
  const repository = { layout, writes: 0, uploads: 0, largestUpload: 0, advanceBranch: false };
  context.mock.method(globalThis, 'fetch', async (requestedURL, options) => {
    const url = new URL(requestedURL);
    if (url.protocol === 'file:') {
      assert.equal(options.headers, undefined, 'players need no access token');
      if (url.pathname.endsWith('/' + manifestPath)) return Response.json(repository.layout);
      const key = url.pathname.slice(url.pathname.lastIndexOf('/game/assets/') + 1);
      assert.equal(options.cache, 'force-cache');
      assert.ok(files.has(key), 'players only see assets in the published tree');
      return new Response(blobs.get(files.get(key)));
    }
    assert.equal(url.host, 'api.github.com');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, `Bearer ${token}`);
    const request = options.body && JSON.parse(options.body);
    if (url.pathname === `${root}/contents/${manifestPath}`) {
      assert.equal(url.searchParams.get('ref'), head);
      assert.equal(options.headers.Accept, 'application/vnd.github.raw+json');
      return Response.json(repository.layout);
    }
    assert.ok(url.pathname.startsWith(`${root}/git/`));
    const path = url.pathname.slice(root.length + 5);
    if (path === 'ref/heads/main') return Response.json({ object: { sha: head } });
    if (path === `commits/${head}`) return Response.json({ tree: { sha: hash(head) } });
    if (path === 'blobs') {
      assert.equal(request.encoding, 'base64');
      const bytes = Buffer.from(request.content, 'base64');
      const sha = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
      repository.uploads++;
      repository.largestUpload = Math.max(repository.largestUpload, bytes.length);
      blobs.set(sha, bytes);
      return Response.json({ sha });
    }
    if (path === 'trees') {
      assert.equal(request.base_tree, hash(head));
      stagedTree = request.tree;
      return Response.json({ sha: hash(JSON.stringify(stagedTree)) });
    }
    if (path === 'commits') {
      assert.deepEqual(request.parents, [head]);
      assert.equal(request.tree, hash(JSON.stringify(stagedTree)));
      stagedCommit = hash(JSON.stringify(request));
      return Response.json({ sha: stagedCommit });
    }
    assert.equal(path, 'refs/heads/main');
    assert.equal(options.method, 'PATCH');
    assert.equal(request.force, false, 'the branch update must be a fast-forward');
    assert.equal(request.sha, stagedCommit);
    if (repository.advanceBranch) return Response.json({ message: 'Update is not a fast forward' }, { status: 422 });
    for (const entry of stagedTree) {
      if (entry.path === manifestPath) repository.layout = JSON.parse(entry.content);
      else if (entry.sha === null) assert.ok(files.delete(entry.path));
      else {
        assert.equal(entry.path, `game/assets/shared-prop-images/${entry.sha}.bin`);
        assert.ok(blobs.has(entry.sha));
        files.set(entry.path, entry.sha);
      }
    }
    head = stagedCommit;
    repository.writes++;
    return Response.json({});
  });
  repository.files = files;
  return repository;
}

test('global publishing preserves editable originals, dependencies and zones and protects newer revisions', async context => {
  const repository = mockRepository(context);
  assert.equal((await loadSharedProps()).includesDefaults, false, 'an older layout still needs the default props');
  assert.deepEqual((await loadSharedProps()).blocks, [], 'older layouts load with no authored blocks');
  const objects = [{ id: 'lamp', name: 'Lamp', nameZh: '吊灯', s: 3, h: 2, width: 1, height: 2,
    behavior: 'image', interactive: true, blob: png, popupImage: png, popupName: '说明.png',
    requires: ['key'], fallZone: { s: 4, h: 1, width: 3, height: 2 } },
  { id: 'key', asset: 'key', name: 'Key', nameZh: '钥匙', s: 9, h: 2, width: 2, height: 1,
    behavior: 'disappear', interactive: true },
  { id: 'ride', name: 'Lift', s: 40, h: 4, width: 2, height: 1, behavior: 'image', interactive: true,
    blob: png, motion: { pivot: {s: 41, h: 3}, path: [{s: 40, h: 4}, {s: 42.6, h: 11}, {s: 48, h: 7}] } }];
  const blocks = [{id: 'test-block', s: 47, h: 3.2, width: 8.4, height: .28}];
  const published = await publishSharedProps(objects, 'initial', token, blocks);
  const loaded = await loadSharedProps();
  assert.equal(loaded.revision, published.revision);
  assert.equal(loaded.includesDefaults, true, 'deleting an original must not reintroduce it on reload');
  assert.deepEqual(loaded.blocks, blocks, 'shared collision blocks retain sizing and placement');
  assert.deepEqual(loaded.props, published.props);
  assert.deepEqual(loaded.props[0].requires, ['key']);
  assert.deepEqual(loaded.props[0].fallZone, objects[0].fallZone);
  assert.equal(loaded.props[1].asset, 'key');
  assert.deepEqual(loaded.props[2].motion, objects[2].motion);
  assert.equal(loaded.props[2].popupImage, undefined, 'a movement object does not need a popup');
  assert.equal(repository.layout.props[1].sprite, undefined, 'built-in PNGs are reused without copying the image into the layout');
  assert.deepEqual(await loaded.props[0].popupImage.arrayBuffer(), await png.arrayBuffer());
  assert.equal(JSON.stringify(repository.layout).includes(token), false);
  await assert.rejects(publishSharedProps([], 'initial', token), /shared layout changed/);
  await assert.rejects(publishSharedProps(objects, published.revision, token, [{...blocks[0], width: .04}]), /invalid position or size/);
  assert.equal(repository.writes, 1, 'a stale editor cannot delete the shared objects');
});

test('legacy inline sprites and popups migrate byte-for-byte and share one stored blob', async context => {
  const bytes = Buffer.from(await png.arrayBuffer());
  const image = { type: png.type, data: bytes.toString('base64') };
  const repository = mockRepository(context, { version: 1, revision: 'initial',
    props: [{ id: 'old', s: 1, h: 2, width: 2, behavior: 'image', sprite: image, popup: image }] });
  const legacy = await loadSharedProps();
  assert.deepEqual(Buffer.from(await legacy.props[0].blob.arrayBuffer()), bytes);
  const migrated = await publishSharedProps(legacy.props, legacy.revision, token);
  assert.equal(repository.layout.version, 2);
  assert.equal(repository.uploads, 1);
  const updated = await loadSharedProps();
  assert.deepEqual(Buffer.from(await updated.props[0].popupImage.arrayBuffer()), bytes);
  await publishSharedProps([], migrated.revision, token);
  assert.equal(repository.files.size, 0, 'removing the last reference removes the chunk from main');
});

test('a 100 MiB image can join an existing layout and round-trips in bounded chunks', async context => {
  const limit = 100 * 1024 * 1024, chunk = 8 * 1024 * 1024;
  const zeros = new Uint8Array(chunk);
  const file = new Blob([png, ...Array(12).fill(zeros), zeros.subarray(0, limit - 12 * chunk - png.size)], { type: 'image/png' });
  const existing = { ...prop, id: 'existing', sprite: { type: png.type, data: Buffer.from(await png.arrayBuffer()).toString('base64') } };
  delete existing.blob;
  const repository = mockRepository(context, { version: 1, revision: 'initial', props: [existing] });
  assert.equal(file.size, limit);
  const legacy = await loadSharedProps();
  const saved = await publishSharedProps([...legacy.props, { ...prop, blob: file }], legacy.revision, token);
  assert.equal(repository.layout.props[1].sprite.chunks.length, 13);
  assert.ok(JSON.stringify(repository.layout).length < 2048);
  assert.equal(repository.largestUpload, chunk);
  const loaded = await loadSharedProps();
  const digest = async blob => {
    const hash = createHash('sha256');
    for await (const bytes of blob.stream()) hash.update(bytes);
    return hash.digest('hex');
  };
  assert.equal(await digest(loaded.props[0].blob), await digest(png));
  assert.equal(await digest(loaded.props[1].blob), await digest(file));
  const written = repository.uploads;
  const moved = await publishSharedProps([loaded.props[0], { ...loaded.props[1], s: 5 }], saved.revision, token);
  assert.equal(repository.uploads, written, 'moving an object reuses its images');
  await assert.rejects(publishSharedProps([{ ...prop, blob: new Blob([file, 'x']) }], moved.revision, token), /Each published image must be 100 MB/);
  await assert.rejects(publishSharedProps([{ ...prop, blob: file, popupImage: file },
    { ...existing, blob: new Blob(['x']) }], moved.revision, token), /total 200 MB/);
  assert.equal(repository.writes, 2);
});

test('a racing branch update leaves the previous layout and its images visible together', async context => {
  const repository = mockRepository(context);
  repository.advanceBranch = true;
  await assert.rejects(publishSharedProps([prop], 'initial', token), /shared layout changed/);
  assert.equal(repository.writes, 0);
  assert.equal(repository.files.size, 0);
  assert.equal((await loadSharedProps()).revision, 'initial');
});
