import { WORLD } from './world.js?v=20261123b';
import { normalizeMotion } from './prop-motion.js?v=20261127e';

const repository = 'https://api.github.com/repos/FengZiqian0206/NaiLong';
const manifestPath = 'game/assets/shared-props.json';
const chunkDirectory = 'shared-prop-images';
const localManifest = new URL('./assets/shared-props.json', import.meta.url);
const publicManifest = `https://raw.githubusercontent.com/FengZiqian0206/NaiLong/refs/heads/main/${manifestPath}`;
const photoTypes = ['image/png', 'image/jpeg', 'image/webp'];
const modes = ['bounce', 'disappear', 'image', 'scene'];
export const MAX_SHARED_IMAGE_BYTES = 100 * 1024 * 1024;
const maxLayoutImageBytes = 2 * MAX_SHARED_IMAGE_BYTES;
const chunkBytes = 8 * 1024 * 1024;
const legacyManifestLimit = 16 * 1024 * 1024;
const shaPattern = /^[0-9a-f]{40}$/;
const invalidImage = 'An image in the shared layout is invalid.';
const imageLimitMessage = 'Each published image must be 100 MB or smaller.';
const totalLimitMessage = 'The images in a shared layout must total 200 MB or less.';

function asBase64(bytes) {
  if (bytes.toBase64) return bytes.toBase64();
  let binary = '';
  for (let start = 0; start < bytes.length; start += 8192) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  }
  return btoa(binary);
}

function fromBase64(text) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text);
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function imageType(bytes) {
  if (bytes.length < 12) return '';
  const matches = (pattern, offset = 0) => pattern.every((byte, index) => bytes[offset + index] === byte);
  if (matches([137, 80, 78, 71, 13, 10, 26, 10])) return 'image/png';
  if (matches([255, 216, 255])) return 'image/jpeg';
  if (matches([82, 73, 70, 70]) && matches([87, 69, 66, 80], 8)) return 'image/webp';
  return '';
}

function legacyImage(image, allowedTypes) {
  if (!image || !allowedTypes.includes(image.type) || typeof image.data !== 'string') throw new Error(invalidImage);
  const bytes = fromBase64(image.data);
  if (imageType(bytes) !== image.type) throw new Error(invalidImage);
  return new Blob([bytes], { type: image.type });
}

function validateImageReference(image, allowedTypes) {
  if (!image || !allowedTypes.includes(image.type) || !Number.isSafeInteger(image.size) ||
    image.size < 12 || image.size > MAX_SHARED_IMAGE_BYTES || !Array.isArray(image.chunks) ||
    image.chunks.length !== Math.ceil(image.size / chunkBytes) ||
    !image.chunks.every(sha => typeof sha === 'string' && shaPattern.test(sha))) throw new Error(invalidImage);
}

function layoutRecords(props) {
  if (!Array.isArray(props) || props.length > 128) throw new Error('A shared layout can contain up to 128 objects.');
  const ids = new Set();
  return props.map(prop => {
    const { id, name, nameZh, asset, s, h, width, height, interactive, behavior, popupName, requires, fallZone, motion } = prop ?? {};
    if (typeof id !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(id) || ids.has(id) ||
      ![s, h, width].every(Number.isFinite) || width < .35 || width > (asset === id ? 48 : 18) ||
      (height !== undefined && (!Number.isFinite(height) || height <= 0))) {
      throw new Error('An object in the shared layout has an invalid placement.');
    }
    ids.add(id);
    const dependencyIds = Array.isArray(requires) ? [...new Set(requires)].filter(value =>
      typeof value === 'string' && /^[a-z0-9_-]{1,80}$/i.test(value) && value !== id).slice(0, 128) : [];
    const zone = fallZone && [fallZone.s, fallZone.h, fallZone.width, fallZone.height].every(Number.isFinite) &&
      fallZone.width >= .25 && fallZone.width <= 512 && fallZone.height >= .25 && fallZone.height <= 512
      ? { s: fallZone.s, h: fallZone.h, width: fallZone.width, height: fallZone.height } : null;
    return { id, name: typeof name === 'string' ? name.slice(0, 255) : 'PNG object',
      nameZh: typeof nameZh === 'string' ? nameZh.slice(0, 255) : undefined,
      asset: asset === id ? asset : undefined, s, h, width, height,
      interactive: interactive !== false, behavior: modes.includes(behavior) ? behavior : 'bounce',
      popupName: typeof popupName === 'string' ? popupName.slice(0, 255) : undefined,
      requires: dependencyIds, fallZone: zone, motion: normalizeMotion(motion) };
  });
}

function layoutBlocks(blocks = []) {
  if (!Array.isArray(blocks) || blocks.length > 128) throw new Error('A layout can contain up to 128 collision blocks.');
  const ids = new Set();
  return blocks.map(block => {
    const { id, s, h, width, height } = block ?? {};
    if (typeof id !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(id) || ids.has(id) ||
      ![s, h, width, height].every(Number.isFinite) || width < .1 || width > 48 || height < .08 || height > 20 ||
      h - height / 2 <= -WORLD.ringRadius + 1) throw new Error('A collision block has an invalid position or size.');
    ids.add(id);
    return { id, s, h, width, height };
  });
}

function parseLayout(text) {
  // Version 1 contains inline base64. Version 2 only contains placement and chunk references.
  if (text.length > legacyManifestLimit) throw new Error('The shared layout is too large.');
  const { version, revision, props, includesDefaults, blocks } = JSON.parse(text);
  if (![1, 2].includes(version) || typeof revision !== 'string' ||
    (revision !== 'initial' && !/^[0-9a-f-]{36}$/i.test(revision))) {
    throw new Error('This shared layout could not be read.');
  }
  const records = layoutRecords(props);
  let size = 0;
  records.forEach((prop, index) => {
    const { sprite, popup } = props[index];
    if (prop.interactive && !prop.motion && prop.behavior === 'image' && !popup) throw new Error('A shared image interaction has no image.');
    if (version === 2) {
      if (!prop.asset) {
        validateImageReference(sprite, ['image/png']);
        size += sprite.size;
      }
      if (popup) {
        validateImageReference(popup, photoTypes);
        size += popup.size;
      }
    }
  });
  if (size > maxLayoutImageBytes) throw new Error(totalLimitMessage);
  return { version, revision, props, records, blocks: layoutBlocks(blocks), includesDefaults: includesDefaults === true };
}

async function readLayout(manifestURL, deferImages = false) {
  const response = await fetch(manifestURL, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error('The shared layout is unavailable.');
  const { version, revision, props, records, blocks, includesDefaults } = parseLayout(await response.text());
  const downloads = new Map();
  async function readImage(image, allowedTypes) {
    if (version === 1) return legacyImage(image, allowedTypes);
    const parts = [];
    for (const sha of image.chunks) {
      if (!downloads.has(sha)) {
        const url = new URL(`${chunkDirectory}/${sha}.bin`, manifestURL);
        const options = { cache: 'force-cache', credentials: 'omit', signal: AbortSignal.timeout(120000) };
        downloads.set(sha, fetch(url, options).then(async response => {
          if (response.status === 404 && url.hostname === 'raw.githubusercontent.com') {
            // Main may have moved since we read the manifest. Fetch the immutable blob.
            response = await fetch(`${repository}/git/blobs/${sha}`, {
              ...options, headers: { Accept: 'application/vnd.github.raw+json' },
            });
          }
          if (!response.ok) throw new Error('The shared layout is unavailable.');
          return response.blob();
        }));
      }
      const part = await downloads.get(sha);
      if (part.size !== Math.min(chunkBytes, image.size - parts.length * chunkBytes)) throw new Error(invalidImage);
      parts.push(part);
    }
    const blob = new Blob(parts, { type: image.type });
    if (imageType(new Uint8Array(await blob.slice(0, 12).arrayBuffer())) !== image.type) throw new Error(invalidImage);
    return blob;
  }
  // Keep downloads bounded even when all objects use independent images.
  let next = 0;
  async function hydrate(index) {
    const { sprite, popup } = props[index];
    return { ...records[index],
      blob: records[index].asset ? undefined : await readImage(sprite, ['image/png']),
      popupImage: popup ? await readImage(popup, photoTypes) : undefined,
    };
  }
  if (deferImages) {
    const placements = records.map((record, index) => ({ ...record, loadImages: () => hydrate(index) }));
    return { revision, blocks, includesDefaults, props: placements };
  }
  async function readObjects() {
    while (next < records.length) {
      const index = next++;
      records[index] = await hydrate(index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, records.length) }, readObjects));
  return { revision, blocks, includesDefaults, props: records };
}

export async function loadSharedProps({ deferImages = false } = {}) {
  if (deferImages) return readLayout(localManifest, true);
  if (localManifest.origin === 'https://fengziqian0206.github.io' && localManifest.pathname.startsWith('/NaiLong/')) {
    // A saved layout is public as soon as the commit reaches GitHub, even while Pages rebuilds.
    try { return await readLayout(`${publicManifest}?t=${Date.now()}`); }
    catch { /* The deployed layout is available as a same-origin fallback. */ }
  }
  return readLayout(localManifest);
}

const conflictMessage = 'The shared layout changed. Keep your local draft, reload the game and review it before publishing again.';

async function githubRequest(url, token, options = {}, accept = 'application/vnd.github+json') {
  let response;
  try {
    response = await fetch(url, {
      ...options, cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(120000),
      headers: { Accept: accept, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28' },
    });
  } catch {
    throw new Error('GitHub could not be reached. Your local edits are still open.');
  }
  if (response.status === 401) throw new Error('This GitHub access token is invalid or expired.');
  if (response.status === 403 || response.status === 404) {
    throw new Error('GitHub denied access. Give the token Contents read and write access to FengZiqian0206/NaiLong.');
  }
  if (response.status === 409 || (response.status === 422 && options.method === 'PATCH' &&
    /fast.forward/i.test((await response.clone().json().catch(() => ({}))).message ?? ''))) throw new Error(conflictMessage);
  if (!response.ok) throw new Error(`GitHub could not publish this layout (${response.status}). Your local edits are still open.`);
  return response;
}

async function gitBlobSha(bytes) {
  const header = new TextEncoder().encode(`blob ${bytes.length}\0`);
  const object = new Uint8Array(header.length + bytes.length);
  object.set(header);
  object.set(bytes, header.length);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-1', object));
  return Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function publishSharedProps(definitions, expectedRevision, token, collisionBlocks) {
  const access = String(token ?? '').trim();
  if (!/^github_pat_[a-z0-9_]+$/i.test(access)) throw new Error('Enter a fine-grained GitHub access token.');
  const records = layoutRecords(definitions);
  const blocks = layoutBlocks(collisionBlocks);
  let total = 0;
  for (const [index, prop] of records.entries()) {
    const { blob, popupImage } = definitions[index];
    if (!prop.asset && !(blob instanceof Blob)) throw new Error('Choose an image for the object before publishing.');
    if (prop.interactive && !prop.motion && prop.behavior === 'image' && !popupImage) throw new Error('Choose a popup image before publishing.');
    for (const image of [prop.asset ? null : blob, popupImage]) {
      if (!image) continue;
      if (!(image instanceof Blob)) throw new Error('The layout contains an unsupported image.');
      if (image.size > MAX_SHARED_IMAGE_BYTES) throw new Error(imageLimitMessage);
      total += image.size;
    }
  }
  if (total > maxLayoutImageBytes) throw new Error(totalLimitMessage);

  async function git(path, method = 'GET', body) {
    const response = await githubRequest(`${repository}/git/${path}`, access, { method, body: JSON.stringify(body) });
    return response.json();
  }
  const head = (await git('ref/heads/main')).object.sha;
  const base = await git(`commits/${head}`);
  const response = await githubRequest(`${repository}/contents/${manifestPath}?ref=${head}`, access, {}, 'application/vnd.github.raw+json');
  const current = parseLayout(await response.text());
  if (current.revision !== expectedRevision) throw new Error(conflictMessage);

  const previousChunks = new Set();
  if (current.version === 2) {
    for (const { sprite, popup } of current.props) {
      for (const image of [sprite, popup]) {
        if (image) for (const sha of image.chunks) previousChunks.add(sha);
      }
    }
  }
  const nextChunks = new Set();
  const tree = [];
  const chunkEntry = (sha, deleted = false) => ({
    path: `game/assets/${chunkDirectory}/${sha}.bin`, mode: '100644', type: 'blob', sha: deleted ? null : sha,
  });

  async function writeImage(blob, allowedTypes) {
    const type = imageType(new Uint8Array(await blob.slice(0, 12).arrayBuffer()));
    if (!allowedTypes.includes(type)) throw new Error('The layout contains an unsupported image.');
    const chunks = [];
    for (let offset = 0; offset < blob.size; offset += chunkBytes) {
      const bytes = new Uint8Array(await blob.slice(offset, offset + chunkBytes).arrayBuffer());
      const sha = await gitBlobSha(bytes);
      if (!previousChunks.has(sha) && !nextChunks.has(sha)) {
        const created = await git('blobs', 'POST', { encoding: 'base64', content: asBase64(bytes) });
        if (created.sha !== sha) throw new Error(invalidImage);
        tree.push(chunkEntry(sha));
      }
      nextChunks.add(sha);
      chunks.push(sha);
    }
    return { type, size: blob.size, chunks };
  }

  const props = [];
  for (const [index, prop] of records.entries()) {
    const { blob, popupImage } = definitions[index];
    props.push({ ...prop, sprite: prop.asset ? undefined : await writeImage(blob, ['image/png']),
      popup: popupImage ? await writeImage(popupImage, photoTypes) : undefined });
  }
  for (const sha of previousChunks) {
    if (!nextChunks.has(sha)) tree.push(chunkEntry(sha, true));
  }
  const revision = crypto.randomUUID();
  const content = JSON.stringify({ version: 2, revision, includesDefaults: true, props, blocks });
  tree.push({ path: manifestPath, mode: '100644', type: 'blob', content });
  const changed = await git('trees', 'POST', { base_tree: base.tree.sha, tree });
  const commit = await git('commits', 'POST', { message: 'Save shared game objects', tree: changed.sha, parents: [head] });
  // Publishing the branch last makes the manifest and all of its images visible together.
  await git('refs/heads/main', 'PATCH', { sha: commit.sha, force: false });
  return { revision, blocks, includesDefaults: true, props: records.map((prop, index) => ({ ...prop,
    blob: definitions[index].blob, popupImage: definitions[index].popupImage })) };
}
