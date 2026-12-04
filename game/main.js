import { scenePropAssets } from './extension/scene-props.js';
import { placements as parkProps } from './extension/park-placements.js';
import { placements as districtProps } from './extension/district/placements.js';
import {createReview} from './extension/runtime.js?v=20261204-level56';
import {createCommunityMusic, MUSIC_PROP_ID} from './extension/community/index.js?v=20261204-level56';
import { getEndingResults, markEndingMilestone, resetEndingScore } from './ending-score.js';
import { createSceneMusic } from './scene-music.js?v=20261203-bgm';
import * as THREE from '../vendor/three.module.min.js';
import { createPainterlyPass } from './painterly-pass.js?v=20261202-surface-flow';
import { createSpaceWarp } from './space-warp.js?v=20261202-surface-flow';
import { WORLD, PHYSICS, createPlayer, resetPlayer, respawnPlayer, goalLapProgress, nearestSurface } from './physics.js?v=20261127e';
import { createCameraPose, updateCameraPose, frameRouteEnds, frameWholeRing } from './camera.js?v=20261201-overview';
import { setupFullscreen } from './fullscreen.js?v=20261130-rooms';
import { PANELS, SPAWN, GOAL, SCENE_LENGTH, TRANSITIONS, CUSTOM_COLLIDERS, sceneAt, panelAt, transitionAt, floorPoint, worldAt, setCustomColliders } from './scenes.js?v=20261127e';
import { addArtwork } from './artwork.js?v=20261202-scene-prop-release';
import { createPigmentFlow, createRingWash } from './ring-wash.js?v=20261201-erosion';
import { createFinishThreads } from './finish-threads.js?v=20261201-convergence';
import { createCharacter } from './character.js?v=20261201-atmosphere';
import { createCharacterActions } from './character-actions.js?v=20261201-ribbons';
import { createFeedback } from './feedback.js?v=20261201-ribbons';
import { createWeather } from './weather.js?v=20261202-grain-vortices';
import { createBackgroundDots } from './background-dots.js?v=20261202-grain-vortices';
import { createColorStreams } from './color-streams.js?v=20261202-grain-vortices';
import { createFallingSand } from './falling-sand.js?v=20261202-grain-vortices';
import { createParticlePulse } from './particle-pulse.js?v=20261201-ribbons';
import { createPlayerTrail } from './player-trail.js?v=20261201-ribbons';
import { createProps, propPoint } from './props.js?v=20261203-npc-visits';
import { createPropEditor } from './prop-editor.js?v=20261202-scene-prop-release';
import { createPropPopup } from './prop-popup.js?v=20261203-ending';
import { createSchoolLetter } from './school-letter.js';
import { SCHOOL_LETTER_ID } from './ending-props.js';
import { createFamilyPhoto } from './family-photo.js?v=20261201-note';
import { loadSharedProps, publishSharedProps } from './shared-props.js?v=20261202-startup';
import { createPropHud } from './prop-hud.js?v=20261204-level56';
import { createColliderPreview } from './collider-preview.js?v=20261127e';
import { createMotionPreview } from './motion-preview.js?v=20261127e';
import { createSchoolEscort, createSchoolStudent, STUDENT_PROP_ID } from './school-student.js?v=20261202-grain-vortices';
import { createSchoolDialogue } from './school-dialogue.js?v=20261130-race';
import { createSchoolBadgeBoard } from './school-badges.js?v=20261202-grain-vortices';
import { createSchoolBookChallenge, createSchoolBookArtwork, SCHOOL_BOOK_SCENE } from './school-books.js?v=20261203-ending';
import { createSchoolRace, createSchoolRaceArtwork, isPlacedRaceRunner, SCHOOL_RACE_START } from './school-race.js?v=20261202-grain-vortices';

const $ = (id) => document.getElementById(id);
const canvas = $('world');
const sceneMusic = createSceneMusic();
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch {
  $('loading-status').textContent = '无法启动 WebGL，请启用硬件加速后刷新。 / Enable hardware acceleration and reload.';
  throw new Error('WebGL is unavailable');
}
renderer.info.autoReset = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#9bb3a1');
const atmosphere = new THREE.Object3D();
scene.add(atmosphere);
const homeNight = { value: 0 };
const pigmentFlow = createPigmentFlow();
const updateRingWash = createRingWash(scene, homeNight, pigmentFlow);
const finishThreads = createFinishThreads(scene);
const updateWeather = createWeather(scene);
const particlePulse = createParticlePulse(atmosphere);
const particleUniforms = {
  ...particlePulse.uniforms,
  backdrop: { value: null },
  backdropSRGB: { value: 0 },
};
const updateBackgroundDots = createBackgroundDots(atmosphere, canvas, particleUniforms);
const updateColorStreams = createColorStreams(atmosphere, particleUniforms);
const updateFallingSand = createFallingSand(atmosphere, particleUniforms);
const camera = new THREE.OrthographicCamera(-60, 60, 35, -35, .1, 200);
camera.position.z = 100;
const parameters = new URLSearchParams(location.search);
const debug = parameters.has('debug');
const spaceWarp = createSpaceWarp();
const painterly = createPainterlyPass(renderer, {
  spaceWarp, paintEnabled: !(debug && parameters.get('paint') === 'off'),
});
const routeEnd = PANELS.at(-1).start + PANELS.at(-1).length;
const endProgress = routeEnd / WORLD.totalLength;
const player = createPlayer({ bounded: true });
if (debug) {
  const panel = parameters.has('panel') ? PANELS[Number(parameters.get('panel'))] : null;
  const transition = parameters.has('transition') ? TRANSITIONS[Number(parameters.get('transition') || 1) - 1] : null;
  if (panel || transition) {
    const s = transition ? Math.min(GOAL.s, (transition.start + transition.end) / 2)
      : panel.start + (parameters.has('seam') ? panel.length - 1.2 : parameters.has('middle') ? panel.length / 2 : .8);
    Object.assign(player, floorPoint(s), { lapProgress: (s - SPAWN.s) / WORLD.totalLength });
  }
}
// Start the review camera in the requested room before artwork preloading.
const reviewStart=Number(parameters.get('review'));
const previewRoom = reviewStart === 3 || reviewStart === 4;
const showEntry = !previewRoom && (!debug || parameters.has('intro'));
let entryState = showEntry ? 'loading' : 'playing';
const controlsHud = $('controls-hud');
const controlsToggle = $('controls-toggle'), controlsPanel = $('controls-panel');

function setControlsExpanded(expanded) {
  controlsPanel.hidden = !expanded;
  controlsToggle.setAttribute('aria-expanded', String(expanded));
}

controlsToggle.addEventListener('click', event => {
  setControlsExpanded(controlsPanel.hidden);
  if (event.detail) canvas.focus({ preventScroll: true });
});

if (showEntry) {
  canvas.tabIndex = -1;
  controlsHud.hidden = controlsHud.inert = true;
}

function placeAtBedside() {
  const s = 377 * PANELS[0].pixelScale;
  // Stand on the editable ledge when installed, or on the floor beneath it.
  const ledge = CUSTOM_COLLIDERS.find(block =>
    Math.abs(block.s - s) <= block.width / 2 && Math.abs(block.h - 2.57) < .5);
  const point = ledge ? worldAt(s, ledge.maximumRadius - WORLD.ringRadius + WORLD.radius) : floorPoint(s);
  Object.assign(player, point, { tx: -point.ny, ty: point.nx,
    groundId: nearestSurface(point.x, point.y).platformId, lapProgress: point.progress - SPAWN.progress });
}
if (previewRoom) {
  const panel=PANELS[reviewStart===4?3:2], x=reviewStart===4?104:201;
  const s=panel.start+x*panel.pixelScale;
  const point=floorPoint(s);
  Object.assign(player,point,{lapProgress:(s-SPAWN.s)/WORLD.totalLength,respawnScene:panel.index});
}
let localViewHeight = Math.max(28, 40 * window.innerHeight / window.innerWidth);
const cameraPose = createCameraPose(player, localViewHeight);
const keys = new Set();
let paused = false, started = false, finished = false;
let last = performance.now(), accumulator = 0;
let overviewRequested = false, overviewBlend = 0, overviewAngle = 0, overviewDuration = 1.25;
let overviewLoad = null, overviewReady = false, overviewStarted = 0;
let finaleTime = 0;
let resultPhase = 'waiting';
let resultRun = 0;
let resultRetry;
let dismissResults;

function openResults() {
  const run = resultRun;
  resultPhase = 'loading';
  resultRetry?.remove();
  resultRetry = null;
  import('./ending-ui.js?v=20261203-soundtrack').then(async ({ showEndingResults }) => {
    if (run !== resultRun || !finished) return;
    // At full overview the orthographic camera centers the ring at the viewport midpoint.
    // Leave the innermost 13 world units of the painted roads outside the dialog.
    const ringPercent = 100 * (WORLD.ringRadius - 13) / Math.min(camera.right, camera.top);
    $('game').style.setProperty('--ending-ring-size', `min(${ringPercent}vw, ${ringPercent}dvh)`);
    const dismiss = showEndingResults({ ...getEndingResults(), audio: false, onClose: restart });
    dismissResults = dismiss;
    await dismiss.ready;
    if (run !== resultRun || !finished) return;
    $('game').classList.add('ending-ring-open');
    resultPhase = 'open';
  }).catch(() => {
    if (run !== resultRun || !finished) return;
    dismissResults?.(false);
    dismissResults = null;
    resultPhase = 'retry';
    resultRetry = document.createElement('button');
    resultRetry.className = 'ending-retry';
    resultRetry.textContent = '重新载入旅程结算 / Retry results';
    resultRetry.onclick = openResults;
    $('game').append(resultRetry);
    resultRetry.focus();
  });
}

function requestOverview(enabled, duration = 1.25) {
  if (overviewBlend === 0 || overviewBlend === 1) {
    const turn = Math.PI * 2;
    overviewAngle = Math.round(cameraPose.angle / turn) * turn;
  }
  overviewRequested = enabled;
  overviewDuration = duration;
}

function resetOverview() {
  overviewRequested = false;
  overviewBlend = 0;
  overviewLoad = null;
  overviewReady = false;
  finaleTime = 0;
}

function material(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide });
}
function disk(radius, color, x, y, z, parent = scene) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 40), material(color));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
const goalPoint = GOAL;
const goal = new THREE.Mesh(new THREE.RingGeometry(.85, .94, 48), material('#f3d790'));
goal.position.set(goalPoint.x, goalPoint.y, 2);
scene.add(goal);
const goalCore = disk(.22, '#e4bc81', goalPoint.x, goalPoint.y, 2);

// Gravity indicator points from the character towards its nearest ground.
const arrow = new THREE.Group();
const arrowGeometry = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(0, -.9, 2), new THREE.Vector3(0, -1.6, 2),
  new THREE.Vector3(-.17, -1.38, 2), new THREE.Vector3(0, -1.6, 2),
  new THREE.Vector3(.17, -1.38, 2), new THREE.Vector3(0, -1.6, 2),
]);
arrow.add(new THREE.LineSegments(arrowGeometry, new THREE.LineBasicMaterial({ color: '#d76545' })));
scene.add(arrow);
let updateArtwork, character, props;
try {
  const initialWidth = localViewHeight * window.innerWidth / window.innerHeight;
  [updateArtwork, character, props] = await Promise.all([
    addArtwork(scene, frameRouteEnds(cameraPose, initialWidth, localViewHeight, endProgress), initialWidth, localViewHeight, { night: homeNight, pigmentFlow }),
    createCharacter(scene, WORLD.radius), createProps(scene, {
      sceneAssets: scenePropAssets([[2, parkProps], [3, districtProps]]),
      onMilestone: markEndingMilestone,
      isScripted: prop => prop.id === STUDENT_PROP_ID || isPlacedRaceRunner(prop), night: homeNight,
    }),
  ]);
}
catch(error) { $('loading-status').textContent = '场景加载失败，请刷新重试。 / Scene artwork could not load. Please reload.'; throw error; }
const hero = character.object;
const feedback = createFeedback(atmosphere, WORLD.radius);
const playerTrail = createPlayerTrail(atmosphere, WORLD.radius, particlePulse.uniforms);
const actions = createCharacterActions(player, character, feedback,
  (kind, position, strength) => spaceWarp.trigger(kind, position, performance.now() * .001, strength));
const glowPalette = ['#ffc184', '#a5e8ff', '#e7a2ff', '#ff875c', '#78e4f5', '#f7b7ee']
  .map(hex => new THREE.Color(hex));
const glowIntensity = [.92, .78, 1.13, 1.02, .84, .86];
const glowColor = new THREE.Color();

$('minimap').style.setProperty('--course-end', `${endProgress}turn`);
const mapPlayer = $('map-player'), progressBar = $('ring-progress');
const progressText = $('progress').firstChild;
let mapPosition, mapUpdatedAt = -Infinity, lastPercent = -1;

function updateRouteHud(now) {
  if (now - mapUpdatedAt >= 1000 / 30) {
    mapUpdatedAt = now;
    // Route progress measures clockwise turns from the top of the world.
    const position = Math.round(player.progress * 10000) / 10000;
    if (position !== mapPosition) {
      mapPlayer.style.transform = `rotate(${position}turn)`;
      mapPosition = position;
    }
  }
  const percent = finished ? 100 : Math.min(99, Math.max(0, Math.floor(player.lapProgress / goalLapProgress * 100)));
  if (percent !== lastPercent) {
    progressText.nodeValue = String(percent).padStart(2, '0');
    progressBar.setAttribute('aria-valuenow', percent);
    lastPercent = percent;
  }
}
function clearInput() {
  keys.clear();
  actions.cancelJump();
}
const pointerPoint = new THREE.Vector3(), promptPoint = new THREE.Vector3();
const popup = createPropPopup($('game'), { clearInput });
const focusGame = () => canvas.focus({ preventScroll: true });
const communityMusic = createCommunityMusic($('game'), { clearInput, focusGame });
const familyPhoto = createFamilyPhoto($('game'), { clearInput, focusGame });
const schoolLetter = createSchoolLetter($('game'), { clearInput, focusGame, onComplete: () => markEndingMilestone('letter') });
const propHud = createPropHud($('game'));
const pickupPoint = new THREE.Vector3();

function collectProp(interaction) {
  const visual = props.pickupVisual(interaction.id);
  if (!visual) return propHud.collect(interaction);
  const { image, s, h, width, height } = visual;
  const rect = canvas.getBoundingClientRect();
  const corners = [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]].map(([u, v]) => {
    const point = worldAt(s + width * u, h + height * v);
    pickupPoint.set(point.x, point.y, -1).project(camera);
    return { x: rect.left + (pickupPoint.x + 1) * rect.width / 2,
      y: rect.top + (1 - pickupPoint.y) * rect.height / 2 };
  });
  propHud.collect(interaction, { image, corners });
}
let propPromptVisible = false;
let review = null;
let authoredBlocks = [], bookPlatforms = [], bookRetryNotice = 0;
function syncCollisionBlocks() {
  const blocks = [...authoredBlocks, ...bookPlatforms];
  if (review) review.editorBlocks(blocks);
  else setCustomColliders(blocks);
}
const schoolBooks = createSchoolBookChallenge(blocks => {
  bookPlatforms = blocks;
  syncCollisionBlocks();
}, () => markEndingMilestone('books'));
const updateBookArtwork = createSchoolBookArtwork(scene, schoolBooks);
const bookStatus = $('school-book-status');
let markCollisionsReady;
const collisionsReady = new Promise(resolve => { markCollisionsReady = resolve; });
let canWalk = false;
const editor = createPropEditor({
  root: $('game'), canvas, clearInput, publishSharedProps, defaultProps: props.defaults, scenePresets: props.scenePresets, revealProp: prop => review?.reveal(prop),
  previewZone: props.previewZone,
  setCollisionBlocks(blocks) {
    authoredBlocks = blocks;
    canWalk = true;
    markCollisionsReady();
    syncCollisionBlocks();
  },
  previewCollisionBlocks: createColliderPreview(scene),
  previewMotion: createMotionPreview(scene),
  async loadSharedProps() {
    const shared = await loadSharedProps({ deferImages: true });
    if (shared.includesDefaults) return shared;
    const layout = new Map(props.defaults.map(prop => [prop.id, prop]));
    for (const prop of shared.props) layout.set(prop.id, prop);
    return { ...shared, props: [...layout.values()] };
  },
  getPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointerPoint.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2, 0);
    pointerPoint.unproject(camera);
    return propPoint(pointerPoint.x, pointerPoint.y);
  },
  addProp: props.add, pickProp: props.pick, editProp: props.edit, removeProp: props.remove, selectProp: props.select,
  async restoreProps(definitions) {
    const ids = new Set(definitions.map(prop => prop.id));
    for (const prop of props.defaults) if (!ids.has(prop.id)) props.remove(prop.id);
    // Each decode can allocate a full-resolution bitmap before downsampling.
    const restored = [];
    for (let start = 0; start < definitions.length; start += 2) {
      const pair = definitions.slice(start, start + 2);
      const results = await Promise.allSettled(pair.map(async prop => props.add(prop.loadImages ? await prop.loadImages() : prop)));
      for (const result of results) {
        if (result.status === 'fulfilled') restored.push(result.value);
      }
    }
    return restored;
  },
});
let propsReady = false;
void editor.ready.then(() => { propsReady = true; canvas.dataset.layoutReady = 'true'; });
const escort = createSchoolEscort();
const student = createSchoolStudent(scene, escort);
const badgeBoard = createSchoolBadgeBoard(scene);
const schoolRace = createSchoolRace();
const raceArtwork = createSchoolRaceArtwork(scene, schoolRace);
const raceCountdown = $('school-race-countdown');
const schoolDialogue = createSchoolDialogue($('game'), {
  clearInput, focusGame,
});
const interactionModalOpen = () => resultPhase !== 'waiting' || popup.active || familyPhoto.active || schoolLetter.active || schoolDialogue.active || communityMusic.active || review.modal;

review=createReview({scene,root:$('game'),canvas,camera,player,keys,clearInput,
  previewRoom, interactive:()=>!editor.active && !finished && !paused && !schoolRace.active, props,
  snapCamera(){schoolRace.reset();started=true;paused=document.hidden;finished=false;actions.cancelJump();playerTrail.reset();particlePulse.reset();spaceWarp.reset();resetOverview();accumulator=0;Object.assign(cameraPose,createCameraPose(player,localViewHeight));}});
syncCollisionBlocks();

function canTalkToStudent() {
  return propsReady && student.ready && !player.falling &&
    escort.canTalk(player.progress * WORLD.totalLength, Math.hypot(player.x, player.y) - WORLD.ringRadius);
}

function badgeBoardPrompt() {
  if (propsReady && !player.falling) {
    return badgeBoard.prompt(player.progress * WORLD.totalLength, Math.hypot(player.x, player.y) - WORLD.ringRadius);
  }
}

function schoolRacePrompt() {
  if (propsReady && raceArtwork.ready && !player.falling) {
    return schoolRace.prompt(player.progress * WORLD.totalLength, Math.hypot(player.x, player.y) - WORLD.ringRadius);
  }
}

function beginSchoolRace() {
  const spot = floorPoint(SCHOOL_RACE_START);
  const travel = spot.progress - player.progress;
  clearInput();
  actions.reset();
  Object.assign(player, spot, {
    vx: 0, vy: 0, grounded: true, groundId: null, airJumpUsed: false, falling: false,
    lapProgress: player.lapProgress + travel - Math.round(travel),
  });
  Object.assign(cameraPose, createCameraPose(player, localViewHeight));
  schoolRace.start();
  accumulator = 0;
  started = true;
}

function followRide(position) {
  const anchor = worldAt(position.s);
  const travel = anchor.progress - player.progress;
  Object.assign(player, {
    x: position.x, y: position.y, vx: 0, vy: 0, nx: anchor.nx, ny: anchor.ny,
    tx: -anchor.ny, ty: anchor.nx, progress: anchor.progress,
    lapProgress: player.lapProgress + travel - Math.round(travel),
    grounded: Boolean(position.nativeRide), groundId: null, airJumpUsed: false, falling: false,
  });
}

function disembark(position) {
  if (!position) return;
  followRide(position);
  actions.interact();
}

function restart() {
  dismissResults?.(false);
  dismissResults = null;
  $('game').classList.remove('ending-ring-open');
  setControlsExpanded(false);
  resultRun++;
  resultPhase = 'waiting';
  resultRetry?.remove();
  resultRetry = null;
  resetEndingScore();
  review.reset(); resetPlayer(player); clearInput();
  if (showEntry) placeAtBedside();
  actions.reset();
  playerTrail.reset();
  particlePulse.reset();
  spaceWarp.reset();
  props.reset(player);
  homeNight.value = 0;
  propHud.reset();
  escort.reset();
  schoolLetter.reset();
  badgeBoard.reset();
  schoolBooks.reset();
  schoolRace.reset();
  bookRetryNotice = 0;
  Object.assign(cameraPose, createCameraPose(player, localViewHeight));
  resetOverview();
  accumulator = 0; paused = false; finished = false; started = false;
  canvas.focus({ preventScroll: true });
}
const movementKeys = ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'];
const playKeys = [...movementKeys, 'Space', 'KeyE'];
const isEditingField = event => event.target.closest?.('input, select, textarea, [contenteditable]');
const isTyping = event => event.target.closest?.('input:not([type]), input[type=text], input[type=password], textarea, [contenteditable]');
function unlockAudio() {
  void feedback.unlock();
  void sceneMusic.unlock();
}
window.addEventListener('keydown', (event) => {
  // Resume audio before fullscreen can consume the same input gesture.
  if (entryState === 'playing' && !interactionModalOpen() && event.isTrusted && !event.repeat &&
    !isEditingField(event) && (playKeys.includes(event.code) || event.code === 'KeyV')) unlockAudio();
}, { capture: true });
canvas.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', (event) => {
  if (entryState !== 'playing' || interactionModalOpen() || event.altKey || event.ctrlKey || event.metaKey) return;
  if (finished && event.code !== 'KeyR') return;
  if (event.code === 'KeyP' && !event.repeat && !isTyping(event)) {
    event.preventDefault();
    if (schoolRace.active) return;
    if (props.ridingId) disembark(props.exitRide());
    editor.toggle();
    return;
  }
  if (event.code === 'Escape' || event.code === 'KeyF' || isEditingField(event)) return;
  if (event.target.closest?.('button, summary') && ['Space', 'Enter'].includes(event.code)) return;
  if (playKeys.includes(event.code) || ['KeyR', 'KeyV'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  if (event.code === 'KeyR') return restart();
  if (event.code === 'KeyV') { requestOverview(!overviewRequested); return; }
  if (paused || !playKeys.includes(event.code)) return;
  if (event.code === 'KeyE' && !editor.active) {
    const time = performance.now() * .001;
    particlePulse.trigger(player, time, glowColor);
    spaceWarp.trigger('interact', player, time);
  }
  if (finished) return;
  started = true;
  if (event.code === 'KeyE') {
    if (editor.active || schoolRace.active) return;
    keys.add('KeyE');
    if (review.interact()) { actions.interact(); return; }
    if (props.ridingId) { disembark(props.exitRide()); return; }
    if (canTalkToStudent()) {
      actions.interact();
      schoolDialogue.show('intro', escort.accept);
      return;
    }
    if (schoolRacePrompt()) {
      actions.interact();
      schoolDialogue.show('raceInvite', beginSchoolRace);
      return;
    }
    if (badgeBoardPrompt()) {
      const inserted = badgeBoard.place();
      if (inserted.length) actions.interact();
      for (const id of inserted) propHud.remove(id);
      return;
    }
    const interaction = player.falling || !propsReady ? null : props.interact(player);
    if (interaction?.type === 'blocked') return;
    if (interaction?.type === 'ride') {
      actions.cancelJump();
      // Entering while walking requires a fresh press to steer this ride.
      if (props.awaitingRideInput) for (const code of movementKeys) keys.delete(code);
      followRide(interaction);
    }
    actions.interact();
    if (interaction?.type === 'image') {
      if (interaction.id === MUSIC_PROP_ID) communityMusic.open();
      else if (interaction.id === SCHOOL_LETTER_ID && !schoolLetter.complete) schoolLetter.show(interaction.image);
      else void popup.show(interaction.image).then(shown => { if (shown) props.imageShown(interaction.id); });
    }
    if (interaction?.type === 'family-photo') familyPhoto.show();
    if (interaction?.type === 'pickup' && (!interaction.schoolBadge || badgeBoard.collect(interaction))) {
      if (interaction.schoolBadge && badgeBoard.held + badgeBoard.lit === 3) markEndingMilestone('medals');
      collectProp(interaction);
    }
  }
  else if (event.code === 'Space') {
    if (review.inverted) { review.detach(); return; }
    if (props.nativeRide) { disembark(props.exitRide()); actions.requestJump(); return; }
    if (!props.ridingId && !review.hold && schoolRace.stage !== 'countdown') actions.requestJump();
  }
  else {
    if (props.awaitingRideInput && movementKeys.includes(event.code)) props.acknowledgeRideInput();
    keys.add(event.code);
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => { clearInput(); feedback.reset(); paused = true; });
window.addEventListener('focus', () => { paused = false; last = performance.now(); accumulator = 0; });
document.addEventListener('visibilitychange', () => {
  clearInput(); paused = document.hidden;
  if (paused) feedback.reset();
  last = performance.now(); accumulator = 0;
});
canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
function resize() {
  const width = window.innerWidth, height = window.innerHeight;
  const nativeRatio = Math.min(window.devicePixelRatio || 1, 2);
  // Bound fullscreen GPU work on high-density displays. The DOM HUD stays at native resolution.
  const pixelBudget = painterly.paintEnabled ? 2_073_600 : 3_000_000;
  const pixelRatio = Math.min(nativeRatio, Math.sqrt(pixelBudget / (width * height)));
  if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  painterly?.resize();
}
window.addEventListener('resize', resize);
document.addEventListener('fullscreenchange', () => {
  resize();
  if (entryState === 'playing' && !editor.active && !interactionModalOpen()) focusGame();
});
resize();
setupFullscreen($('game'), $('fullscreen'),
  () => entryState === 'playing' && !editor.active && !interactionModalOpen(), previewRoom);

const entry = $('loading');
if (showEntry) {
  overviewBlend = 1;
  requestOverview(true);
  overviewLoad = updateArtwork(cameraPose.progress, cameraPose,
    localViewHeight * window.innerWidth / window.innerHeight, localViewHeight, true, 1);
  const openingOverview = overviewLoad;
  void openingOverview.then(ready => { if (overviewLoad === openingOverview) overviewReady = ready; });
  await Promise.race([collisionsReady, editor.ready]);
  placeAtBedside();
  Object.assign(cameraPose, createCameraPose(player, localViewHeight));
  requestAnimationFrame(() => {
    $('loading-status').hidden = true;
    $('enter-ring').hidden = false;
    controlsHud.hidden = false;
    setControlsExpanded(true);
    $('game').classList.add('ring-entry-ready');
    entryState = 'ready';
  });
  entry.addEventListener('click', () => {
    if (entryState !== 'ready') return;
    entryState = 'approach';
    $('game').classList.remove('ring-entry-ready');
    entry.hidden = true;
    setControlsExpanded(false);
    controlsHud.hidden = true;
    unlockAudio();
    canvas.tabIndex = 0;
    focusGame();
    requestOverview(false, 2.8);
  });
} else entry.hidden = true;

function frame(now) {
  // Keep the world visible and moving behind the modal without competing with its controls.
  if (resultPhase === 'open' && now - last < 1000 / 24) {
    requestAnimationFrame(frame);
    return;
  }
  const delta = Math.min((now - last) / 1000, .05); last = now;
  const lightPosition = player.progress * WORLD.totalLength;
  const lightScene = sceneAt(lightPosition), lightTransition = transitionAt(lightPosition);
  const nextLight = (lightScene + 1) % glowPalette.length;
  const blend = lightTransition
    ? THREE.MathUtils.smoothstep(lightPosition, lightTransition.start, lightTransition.end) : 0;
  sceneMusic.update({ sceneIndex: lightScene, mixToNext: lightScene === 5 ? 0 : blend,
    finished, paused: document.hidden, ducked: communityMusic.active });
  const glowStrength = THREE.MathUtils.lerp(glowIntensity[lightScene], glowIntensity[nextLight], blend);
  glowColor.copy(glowPalette[lightScene]).lerp(glowPalette[nextLight], blend);
  feedback.setGlowColor(glowColor);
  // Shared sprites belong to earlier rooms and may still be decoding in the editor.
  const canStep = canWalk || propsReady || lightScene === 2 || lightScene === 3;
  if (canStep && !paused && !finished && !interactionModalOpen() && started) {
    accumulator += delta;
    const move = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    while (accumulator >= PHYSICS.fixedDt) {
      accumulator -= PHYSICS.fixedDt;
      if (schoolRace.waitForStart(PHYSICS.fixedDt)) continue;
      if (review.stepRail(move,PHYSICS.fixedDt)) continue;
      const ride = props.stepRide(move, PHYSICS.fixedDt);
      if (ride) {
        if (ride.finished) disembark(ride);
        else followRide(ride);
        continue;
      }
      const before = { x: player.x, y: player.y, progress: player.progress, respawnId: player.respawnId };
      actions.step(review.hold ? 0 : move, PHYSICS.fixedDt);
      if (!editor.active && player.respawnId === before.respawnId) {
        const bookHits = schoolBooks.step(before, player, PHYSICS.fixedDt);
        if (bookHits) feedback.emit('land', player, .86);
        if (schoolBooks.hits >= 2) {
          schoolBooks.reset();
          bookRetryNotice = 2.5;
          respawnPlayer(player, SCHOOL_BOOK_SCENE);
        } else if (props.stepHazards(before, player, PHYSICS.fixedDt)) {
          respawnPlayer(player, sceneAt(player.progress * WORLD.totalLength));
        }
      }
      if (player.respawnId !== before.respawnId) {
        props.resetHazards(player);
        if (schoolRace.active) schoolRace.reset();
        clearInput(); actions.reset(); accumulator = 0;
        break;
      }
      if (player.won) {
        finished = true; clearInput();
        requestOverview(true, 3.2);
        break;
      }
      const raceResult = schoolRace.step(before.progress * WORLD.totalLength, player.progress * WORLD.totalLength, PHYSICS.fixedDt);
      if (raceResult) {
        if (raceResult === 'raceWon') markEndingMilestone('footRace');
        schoolDialogue.show(raceResult, beginSchoolRace, schoolRace.reset);
        accumulator = 0;
        break;
      }
      if (!editor.active && escort.step(player.progress * WORLD.totalLength,
        Math.hypot(player.x, player.y) - WORLD.ringRadius, player.grounded, PHYSICS.fixedDt)) {
        markEndingMilestone('student');
        schoolDialogue.show('arrived');
        accumulator = 0;
        break;
      }
    }
  }
  const aspect = window.innerWidth / window.innerHeight;
  const targetHeight = Math.max(28, 40 / aspect);
  const easing = 1 - Math.exp(-delta * 5);
  localViewHeight += (targetHeight - localViewHeight) * easing;
  const riding = Boolean(props.ridingId);
  updateCameraPose(cameraPose, player, delta, localViewHeight, riding);
  const routePosition = player.progress * WORLD.totalLength;
  const localWidth = localViewHeight * aspect;
  const localFrame = frameRouteEnds(cameraPose, localWidth, localViewHeight, endProgress);
  // Give the distant scene textures time to load before revealing the rest of the ring.
  const overviewLimit = overviewReady || (overviewLoad && now - overviewStarted > 1800) ? 1 : .12;
  overviewBlend = overviewRequested
    ? Math.min(overviewLimit, overviewBlend + delta / overviewDuration)
    : Math.max(0, overviewBlend - delta / overviewDuration);
  if (entryState === 'approach' && overviewBlend === 0) {
    entryState = 'playing';
    controlsHud.hidden = controlsHud.inert = false;
  }
  const framed = frameWholeRing(localFrame, localWidth, localViewHeight, overviewBlend, overviewAngle);
  const { viewWidth, viewHeight } = framed;
  // Reveal the strokes as the automatic pullback opens up the ring.
  const growthSeconds = 4.6;
  if (finished && !paused && overviewBlend >= .64) {
    finaleTime = Math.min(growthSeconds, finaleTime + delta);
  }
  const finishGrowth = finaleTime / growthSeconds;
  const timeSeconds = now * .001;
  spaceWarp.update(timeSeconds);
  finishThreads.update(resultPhase === 'open' ? 0 : finishGrowth);
  pigmentFlow.pigmentTime.value = timeSeconds;
  updateRingWash(framed, THREE.MathUtils.smoothstep(finishGrowth, .82, 1));
  particlePulse.update(timeSeconds);
  const courtActive = canvas.parentElement.classList.contains('street-volley-active');
  atmosphere.visible = !courtActive;
  if (atmosphere.visible) {
    updateBackgroundDots(framed, timeSeconds);
    updateColorStreams(framed, timeSeconds);
  }
  camera.position.set(framed.x, framed.y, 100);
  camera.rotation.z = framed.angle;
  if (camera.right !== viewWidth / 2 || camera.top !== viewHeight / 2) {
    camera.left = -viewWidth / 2; camera.right = viewWidth / 2;
    camera.top = viewHeight / 2; camera.bottom = -viewHeight / 2;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
  hero.position.set(player.x, player.y, 0);
  hero.rotation.z = Math.atan2(player.ny, player.nx) - Math.PI / 2 + review.roll;
  hero.visible = !riding || props.nativeRide;
  if (!paused) {
    const tangentSpeed = player.vx * player.ny - player.vy * player.nx;
    character.update(delta, {
      direction: Math.abs(tangentSpeed) > .3 ? Math.sign(tangentSpeed) : 0,
      grounded: player.grounded,
      verticalSpeed: player.vx * player.nx + player.vy * player.ny,
      glowColor, glowStrength,
    });
    feedback.update(delta, { player: riding ? undefined : player, idle: character.state === 'idle' && player.grounded });
    playerTrail.update(delta, {
      player: hero.visible ? player : undefined,
      moving: Math.abs(tangentSpeed) > .3,
      color: glowColor,
    });
  }
  arrow.position.copy(hero.position); arrow.rotation.z = hero.rotation.z;
  arrow.visible = !riding && !player.grounded;
  const pulse = 1 + Math.sin(now * .002) * .12;
  goal.scale.setScalar(pulse); goalCore.scale.setScalar(2 - pulse);
  goal.visible = goalCore.visible = player.lapProgress > .85;
  student.update(paused ? 0 : delta, framed.progress * WORLD.totalLength, viewWidth, viewHeight, editor.active);
  badgeBoard.update(paused ? 0 : delta, framed.progress, viewWidth, viewHeight);
  updateBookArtwork(framed.progress * WORLD.totalLength, viewWidth, viewHeight);
  raceArtwork.update(paused ? 0 : delta, framed.progress * WORLD.totalLength, viewWidth, viewHeight, editor.active);
  const countdown = schoolRace.countdown;
  raceCountdown.hidden = !countdown;
  if (countdown && raceCountdown.textContent !== String(countdown)) raceCountdown.textContent = String(countdown);
  if (!paused) bookRetryNotice = Math.max(0, bookRetryNotice - delta);
  const showBookHits = !editor.active && lightScene === SCHOOL_BOOK_SCENE &&
    schoolBooks.time !== null && schoolBooks.landed < schoolBooks.books.length;
  const bookMessage = bookRetryNotice ? '被砸中两次，回到学校入口 · Back to school entrance'
    : showBookHits ? `被砸中 · Book hits ${schoolBooks.hits} / 2` : '';
  if (bookStatus.textContent !== bookMessage) {
    bookStatus.textContent = bookMessage;
    bookStatus.hidden = !bookMessage;
  }
  review.update(delta, entryState === 'playing' && !editor.active && !finished &&
    !popup.active && !familyPhoto.active && !schoolLetter.active && !schoolDialogue.active && !communityMusic.active &&
    !schoolRace.active, !paused && !document.hidden, camera);
  const canInteract = entryState === 'playing' && !review.hasPrompt && propsReady && !finished &&
    !interactionModalOpen() && !schoolRace.active;
  const studentPrompt = canInteract && !riding && !editor.active && canTalkToStudent() ? escort.prompt : null;
  const racePrompt = canInteract && !riding && !editor.active ? schoolRacePrompt() : null;
  const boardPrompt = canInteract && !riding && !editor.active && !racePrompt ? badgeBoardPrompt() : null;
  props.update(paused ? 0 : delta, player, framed.progress, viewWidth, viewHeight, editor.active,
    canInteract && !studentPrompt && !racePrompt && !boardPrompt);
  communityMusic.update({ camera, prompt: props.prompt,
    enabled: canInteract && !paused && !editor.active && !player.falling && props.activeId === MUSIC_PROP_ID });
  let fallingSand = null;
  if (atmosphere.visible) {
    const sandSources = [...props.sandEmitters, ...review.sandEmitters];
    for (const emitter of [student.sandEmitter, badgeBoard.sandEmitter, raceArtwork.sandEmitter]) {
      if (emitter) sandSources.push(emitter);
    }
    fallingSand = updateFallingSand(framed, timeSeconds, sandSources);
  }
  homeNight.value = THREE.MathUtils.damp(homeNight.value, Number(props.nightActive), 5.8, delta);
  const fullRing = overviewRequested || overviewBlend > 0;
  const artworkReady = updateArtwork(cameraPose.progress, framed, viewWidth, viewHeight, fullRing, overviewBlend);
  if (fullRing && !overviewLoad) {
    overviewStarted = now;
    overviewLoad = artworkReady;
    void artworkReady.then(ready => {
      if (overviewLoad === artworkReady) overviewReady = ready;
    });
  } else if (!fullRing && overviewLoad) {
    overviewLoad = null;
    overviewReady = false;
  }
  const panel = panelAt(routePosition);
  const weather = updateWeather({
    sceneIndex: lightScene,
    mixToNext: blend,
    delta: paused ? 0 : delta,
    hidden: fullRing || finished || courtActive,
    frame: framed,
  });
  feedback.updateThunder(weather.storm, weather.strike && !paused);
  const gardenPrompt = panel === PANELS[4] || panel === PANELS[5] ? review.prompt : null;
  const prompt = review.modal ? null : (gardenPrompt ?? (review.hasPrompt ? null : (studentPrompt ?? racePrompt ?? boardPrompt ?? props.prompt)));
  if (prompt) {
    const point = worldAt(prompt.s, prompt.h);
    promptPoint.set(point.x, point.y, 0).project(camera);
    propHud.showPrompt({ x: (promptPoint.x + 1) * canvas.clientWidth / 2,
      y: (1 - promptPoint.y) * canvas.clientHeight / 2, blocked: prompt.blocked, rideMode: prompt.rideMode,
      blockedSymbol: [PANELS[4],PANELS[5]].includes(panel) ? '×' : undefined });
    propPromptVisible = true;
  } else if (propPromptVisible) {
    propHud.showPrompt(null);
    propPromptVisible = false;
  }
  updateRouteHud(now);
  renderer.info.reset();
  painterly.render(scene, camera, hero.visible ? hero.position : null, WORLD.radius);
  if (finished && overviewBlend === 1 && finishGrowth === 1 && resultPhase === 'waiting') openResults();
  if (debug) canvas.dataset.diagnostics = JSON.stringify({
    review: review.diagnostics(), x: player.x, y: player.y, grounded: player.grounded, groundId: player.groundId, jumps: player.jumps, airJumpUsed: player.airJumpUsed,
    progress: player.progress, paused, finished, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points,
    nx: player.nx, ny: player.ny, cameraAngle: framed.angle, cameraX: camera.position.x, cameraY: camera.position.y, viewHeight, viewWidth,
    elapsed: player.elapsed, vx: player.vx, vy: player.vy, frameDelta: delta, painterly: painterly.paintEnabled,
    overview: overviewRequested, overviewBlend, finishGrowth, weather, fallingSand, entryState,
    ending: { phase: resultPhase, ...getEndingResults() },
    music: sceneMusic.diagnostics,
    falling: player.falling, fallLocked: cameraPose.fallLocked, cameraLift: cameraPose.lift,
    respawns: player.respawnId, respawnScene: player.respawnScene + 1,
    fullscreen: Boolean(document.fullscreenElement),
    scene:sceneAt(routePosition)+1,sceneLength:SCENE_LENGTH,panels:PANELS.length,
    transition: Boolean(transitionAt(routePosition)), lapProgress: player.lapProgress, ringRadius: WORLD.ringRadius,
    character: character.state, glow: '#' + glowColor.getHexString(), feedback: feedback.diagnostics,
    trail: playerTrail.diagnostics,
    particlePulse: particlePulse.diagnostics,
    spaceWarp: spaceWarp.diagnostics, pickupFlights: propHud.flightCount,
    activeProp: props.activeId, blockedProp: prompt?.blocked ?? false, riding: props.ridingId ?? null,
    animatingProp: props.animatingId, collectedProps: props.collectedIds, hazards: props.hazardStates, imagePopup: popup.active,
    schoolStudent: { stage: escort.stage, s: escort.s, direction: escort.direction, dialogue: schoolDialogue.active },
    schoolBadges: { held: badgeBoard.held, lit: badgeBoard.lit, nearBoard: Boolean(boardPrompt) },
    schoolBooks: { time: schoolBooks.time, hits: schoolBooks.hits, landed: schoolBooks.landed, retry: Boolean(bookRetryNotice),
      dropped: schoolBooks.books.filter(book => book.body).length },
    schoolRace: { stage: schoolRace.stage, s: schoolRace.s, countdown, result: schoolRace.result, prompt: Boolean(racePrompt) },
    familyPhoto: familyPhoto.active,
    homeNight: homeNight.value, homeNightActive: props.nightActive, completedProps: props.completedIds,
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
