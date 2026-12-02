import * as THREE from '../vendor/three.module.min.js';
import { PANELS, worldAt } from './scenes.js?v=20261127e';
import { WORLD } from './world.js?v=20261123b';
import { createDroppedProp, stepFallingProp } from './prop-gravity.js?v=20261130-books';

export const SCHOOL_BOOK_SCENE = 1;
const school = PANELS[SCHOOL_BOOK_SCENE];
const atPixel = x => school.start + x * school.pixelScale;
const levelHeight = y => (school.baseline - y) * school.pixelScale;
const approachStart = atPixel(1530), approachEnd = atPixel(1662);
const approachTop = levelHeight(352);
const leftBridgeTop = levelHeight(361), rightBridgeTop = levelHeight(362);
const farDeckStart = atPixel(1850), farDeckEnd = atPixel(1940);
const leftBookHeight = .96, rightBookHeight = 1.04;
const warningLead = .55;
const bookPlan = [
  { s: atPixel(1707), delay: .20, h: 25.8, floor: leftBridgeTop, width: 2.55, height: leftBookHeight, tilt: .11 },
  { s: atPixel(1805), delay: .76, h: 27.3, floor: rightBridgeTop, width: 2.94, height: rightBookHeight, tilt: -.14 },
  { s: atPixel(1697), delay: 1.96, h: 26.5, floor: leftBridgeTop + leftBookHeight, width: 2.60, height: .86, tilt: -.12 },
  { s: atPixel(1813), delay: 2.63, h: 28.1, floor: rightBridgeTop + rightBookHeight, width: 2.34, height: .83, tilt: .16 },
];

function reachedApproach(player) {
  if (!player.grounded) return false;
  const s = player.progress * WORLD.totalLength;
  if (s < approachStart || s > approachEnd) return false;
  const h = Math.hypot(player.x, player.y) - WORLD.ringRadius;
  return Math.abs(h - approachTop - WORLD.radius) < .72;
}

export function createSchoolBookChallenge(setPlatforms, onComplete = () => {}) {
  const books = bookPlan.map(plan => ({ ...plan, body: null }));
  const platforms = [];
  let time = null, hits = 0, crossed = false;

  return {
    books,
    get time() { return time; },
    get hits() { return hits; },
    get landed() { return platforms.length; },
    reset() {
      time = null;
      hits = 0;
      crossed = false;
      for (const book of books) book.body = null;
      if (platforms.length) {
        platforms.length = 0;
        setPlatforms([]);
      }
    },
    step(before, player, dt) {
      if (!crossed && time !== null && hits < 2 && player.grounded) {
        const s = player.progress * WORLD.totalLength;
        const height = Math.hypot(player.x, player.y) - WORLD.ringRadius;
        if (s >= farDeckStart && s <= farDeckEnd && Math.abs(height - approachTop - WORLD.radius) < .85) {
          crossed = true;
          onComplete();
        }
      }
      if (hits >= 2 || platforms.length === books.length) return 0;
      if (time === null) {
        if (!reachedApproach(player)) return 0;
        time = 0;
      }
      time += dt;
      let newHits = 0;
      let addedPlatform = false;
      for (const [index, book] of books.entries()) {
        if (time < book.delay) continue;
        const body = book.body ??= createDroppedProp(book, book.floor);
        if (body.settled) continue;
        if (stepFallingProp(body, before, player, dt)) newHits++;
        if (body.settled) {
          platforms.push({ id: `school-book-${index + 1}`, s: book.s, h: body.height, width: book.width, height: book.height });
          addedPlatform = true;
        }
      }
      if (addedPlatform) setPlatforms(platforms.slice());
      hits += newHits;
      return newHits;
    },
  };
}

export function createSchoolBookArtwork(scene, challenge) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const loader = new THREE.TextureLoader();
  const models = challenge.books.map(book => {
    const bookMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, alphaTest: .08 });
    const bookMesh = new THREE.Mesh(geometry, bookMaterial);
    bookMesh.renderOrder = .65;
    bookMesh.visible = false;
    scene.add(bookMesh);

    const warningMaterial = new THREE.MeshBasicMaterial({ color: '#ffd969', transparent: true, depthWrite: false });
    const warning = new THREE.Mesh(geometry, warningMaterial);
    warning.renderOrder = .6;
    warning.visible = false;
    const board = worldAt(book.s, book.floor + .08);
    warning.position.set(board.x, board.y, -1.5);
    warning.rotation.z = -book.s / WORLD.ringRadius;
    warning.scale.set(book.width * (1 + book.floor / WORLD.ringRadius), .16, 1);
    scene.add(warning);
    return { book, bookMesh, bookMaterial, warning, warningMaterial };
  });

  let texture, loading = false, retryAt = 0;
  async function loadArt() {
    loading = true;
    try {
      texture = await loader.loadAsync(new URL('./assets/school/falling-book.webp', import.meta.url).href);
      texture.colorSpace = THREE.SRGBColorSpace;
      for (const { bookMaterial } of models) {
        bookMaterial.map = texture;
        bookMaterial.needsUpdate = true;
      }
    } catch {
      retryAt = performance.now() + 5000;
    } finally {
      loading = false;
    }
  }

  return function updateBookArtwork(cameraS, viewWidth, viewHeight) {
    const routeDistance = atPixel(1756) - cameraS;
    const distance = Math.abs(routeDistance - Math.round(routeDistance / WORLD.totalLength) * WORLD.totalLength);
    const nearby = distance < Math.max(viewWidth, viewHeight) * .75 + 13;
    if (nearby && !texture && !loading && performance.now() >= retryAt) void loadArt();
    const time = challenge.time;
    for (const { book, bookMesh, warning, warningMaterial } of models) {
      const body = book.body;
      const warningAge = time === null ? -1 : time - book.delay + warningLead;
      warning.visible = nearby && warningAge >= 0 && (!body || !body.bounced) && !body?.settled;
      if (warning.visible) warningMaterial.opacity = .40 + .42 * Math.abs(Math.sin(warningAge * 13));
      bookMesh.visible = nearby && Boolean(texture && body) && !body?.gone;
      if (!bookMesh.visible) continue;
      const point = worldAt(book.s, body.height);
      const sway = body.settled ? 0 : book.tilt * Math.sin((time - book.delay) * 5);
      bookMesh.position.set(point.x, point.y, -1.3);
      bookMesh.rotation.z = -book.s / WORLD.ringRadius + sway;
      bookMesh.scale.set(book.width * (1 + body.height / WORLD.ringRadius), book.height, 1);
    }
  };
}
