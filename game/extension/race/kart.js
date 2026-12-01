import { startRace } from './race.js';

export function createKart(h) {
  let close = null;
  function leave() {
    close = null;
    h.modal(false);
  }
  h.bind('kart-gate', {
    interact() {
      if (close) return;
      h.modal(true);
      close = startRace({onExit:leave, onFinish:result => h.complete('kart-race', result)});
    }
  });
  return {
    reset() { if (close) close(); }
  };
}
