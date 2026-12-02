// Stable IDs from the shared layout. Players can move these objects in the editor.
export const SCHOOL_LETTER_ID = '3d5837e0-aa4c-442e-ad3b-5a6eb974fe98';
const clothes = ['backpack', '6d111518-a8da-49fa-a6d0-ce1284df6ed3', 'c07e06f4-54e5-461f-8040-c98813afe62e'];
const gardenTools = ['9fd44b3d-46db-4e49-82c0-c58fb8ce1512', '1ab04823-4fe7-48e7-99a3-f119e9c4d25e', 'a7d6bc2c-abe1-4ffc-8e23-b9b51786fce1'];
const pots = new Set(['0ca1cc4f-ce24-429f-a21d-0be3805d67d0', '46379c6a-20b4-428e-b24d-254ba34df49b']);
const wateringCan = '32b9ece1-42d5-4e46-b8c9-ef4ee456c25b';
const gardenBench = 'efc098bd-4cda-421a-9129-82ef63e10c2b';
const stationMemories = new Set(['6a3eba8d-11dc-4f94-9e7e-94161c6c871c', 'df0e0aba-f4f7-49bd-96d9-bad521a52851']);

export function createEndingPropTracker(mark) {
  const watered = new Set();
  function hasSet(items, collected) { return items.every(item => collected.has(item)); }
  return {
    pickup(id, collected) {
      if (clothes.includes(id) && hasSet(clothes, collected)) mark('clothes');
      if (gardenTools.includes(id) && hasSet(gardenTools, collected)) mark('gardenSet');
    },
    view(id, collected) {
      if (stationMemories.has(id)) mark('plate');
      if (id === gardenBench && hasSet(gardenTools, collected)) mark('gardenTidy');
      if (pots.has(id) && collected.has(wateringCan)) {
        watered.add(id);
        if (watered.size === pots.size) mark('flowers');
      }
    },
    reset() { watered.clear(); },
  };
}
