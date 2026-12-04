# The Unnamed Realm｜未名之境

## Development Progress · November 2–December 5, 2026

[Play the current build](https://fengziqian0206.github.io/NaiLong/) · [Project overview](README.md)

### November 2–8 · Early Prototype

We drafted the first life-journey outline, explored visual directions and player categories, and built a playable spiral prototype to test movement, local gravity, and the rotating camera.

### November 9–20 · Revised Plan and Scoring Design

We reorganized the journey around Home, School, Amusement Park, Work District, Community, and Garden. We designed eight bilingual player-type results and 32 optional scoring opportunities, with four per type. A typical activity earns 10 points. Challenges earn five for an attempt and five more for success. The highest total determines the result, with a final choice to resolve ties.

![Design board showing the scoring rules and eight bilingual player-type results](artifacts/progress/scoring-design.png)

### November 20–26 · Level Plans and Art

We drew level layouts for all six worlds and produced illustrated backgrounds, transition art, and interactive props. We developed the protagonist's poses and animation frames alongside dialogue and UI designs tailored to each world.

![Six-world production board with level plans, dialogue, UI frames, and backgrounds](artifacts/progress/world-design-board.png)

![Protagonist and character studies with idle, movement, and jump frames](artifacts/progress/character-development.png)

### November 23–30 · Circular World and Shared Editor

We connected the six scenes on a single ring and tuned movement, double jumps, collisions, and camera transitions. We built the in-game editor, opened with **P**, so the team could import PNGs, place interactive props and collision blocks, save personal drafts, and publish shared layouts.

<img src="artifacts/progress/shared-scene-editor.png" width="360" alt="In-game editor showing the item and collision tabs, PNG import, and local and shared save options">

### November 30–December 2 · Playable Interactions

We added activities across the route. Players can restore a family photo and return a dog's bell at Home, escort a student and race at School, watch a puppet show or race karts at the Amusement Park, and sort parcels or play street pinball in the Work District. Community has a playable music board, and the Garden has a reflection bridge and a courtyard to arrange.

### December 1–2 · Scoring Checks and Visual Polish

We implemented and tested scoring for the Garden's reflection bridge and courtyard, including protection against repeated awards. We also prepared the eight player-type descriptions for the finale.

We refined the painterly rendering, weather, and particle effects, added a bilingual opening and a panoramic finale, and improved startup by loading distant artwork later. All **59 automated checks** passed on the reviewed build, including traversal across all six worlds.

### December 3 · Player Testing

We watched players work through the game and noted where they got stuck or were unsure how to proceed. Some players read the X on a locked interaction as a prompt to press the X key.

### December 3–5 · Playtest Revisions and Polish

We replaced the X on locked interactions with a padlock to show that a required item or earlier step is still missing. We rebalanced difficulty across the six worlds and clarified confusing sections, including the entrance to the Garden’s light bridge. We added background music to all six worlds, with crossfades at transitions, and made dialogue, buttons, and interaction prompts more consistent across the game.

At the finish, a constellation chart shows how players scored across the eight play styles, alongside their bilingual result. We adjusted the layout to keep the portrait, title, and buttons inside the chart’s inner frame. The Player Gallery lets players browse all eight types, and each profile now presents its bilingual text and illustration on a single card.

[Gameplay recording](artifacts/gameplay.gif) · [Earlier engineering log](artifacts/game-progress.md)
