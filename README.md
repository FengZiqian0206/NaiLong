[**Play The Unnamed Realm**](https://fengziqian0206.github.io/NaiLong/)

# The Unnamed Realm｜未名之境

## About the Game

**The Unnamed Realm** is a single-player 2D exploration platformer that runs in your browser. You guide a nameless traveler around a painted ring through six places inspired by stages of life. Along the way, you can piece together a family photo, help someone find their classroom, race a rival, or simply stop to play a few notes.

The game's player-type assessment is designed to use the activities you choose to identify one of eight types. The result reflects what you enjoyed doing on that particular journey.

![Gameplay preview showing the traveler approaching the end of the painted ring](artifacts/gameplay.gif)

## Team and Contributions

| Team member | Contributions |
| --- | --- |
| **Ziqian Feng**<br>冯子乾 | Overall game development lead. Built the circular world map and the character movement system. |
| **Wensi Ouyang**<br>欧阳文思 | Game planning, gameplay interactions for Worlds 1–2, and game asset design. |
| **Yanru Meng**<br>蒙彦如 | Game art, gameplay interactions for Worlds 5–6, and game asset design. |
| **Renji Li**<br>李仁骥 | Level layout design and gameplay interactions for Worlds 3–4. |

## Game Concept

The ring traces a life journey from the familiarity of home to school, play, work, community, and a final garden. Gravity pulls the traveler toward the center of the ring, so the view rotates as you move between worlds. You can turn back to revisit earlier places or keep following the main route.

Each world offers optional activities that reveal different ways of enjoying a game. A locked door invites discovery, a race offers competition, and a neighbor gives you a reason to pause. Your actions can leave visible traces, such as a restored photograph, a lit badge display, or a courtyard arranged to your liking.

## The Six Worlds

| World | Activities in the playable build |
| --- | --- |
| **1. Home** | Gather three fragments to restore a family photo and turn it over to read the bilingual note. Find a key that brings nightfall near the red door, or return the dog's missing bell. |
| **2. School** | Walk a transfer student to the classroom, collect star badges to light the display, dodge falling books and climb over the stacks, or challenge a rival to a footrace. |
| **3. Amusement Park** | Investigate a door behind a mirror, watch a puppet show, try the kart race, launch fireworks, or take a boat out to fish. |
| **4. Work District** | Collect work gear and try walking on the ceiling, investigate an unnumbered workshop, help a courier sort parcels, restore a freight bridge, or try street volley and a rhythm challenge. |
| **5. Community** | Explore a neighborhood around an old station, meet a resident, and play individual notes on the square's music board. |
| **6. Garden** | Activate mirrors to form a bridge across the water, or arrange a bench, planter, and lamp in a private courtyard before reaching the final arch. |

### Controls

| Input | Action |
| --- | --- |
| **A / D** or **← / →** | Move along the ring |
| **Space** | Jump. Press again in midair to double jump |
| **E** | Send out a pulse and interact with nearby objects or characters |
| **V** | Toggle the full-ring view |
| **R** | Restart |
| **F / Esc** | Toggle fullscreen with F or exit with Esc |

## Player Types and Scoring

The design gives each type **four optional scoring opportunities**, for **32 across the six worlds**. Each opportunity counts once toward a single type and is worth up to 10 points. Each type has a maximum of **40 points**. Required route actions earn zero points. Skipping an activity, failing a challenge, and taking a detour carry zero penalties.

| Code | Player type | Scoring action | Points per opportunity |
| --- | --- | --- | --- |
| **A** | **Curious Explorer** | Find a key and open an optional door to an unknown place. | +10 |
| **B** | **Imaginative Dreamer** | Choose to follow an optional story through to its ending. | +10 |
| **C** | **Determined Challenger** | Attempt an optional puzzle, bridge repair, or platforming challenge. | +5 for attempting, +5 more for succeeding |
| **D** | **Goal-Driven Collector** | Collect a designated cosmetic item or complete a set. | +10 |
| **E** | **Caring Companion** | Help a character complete a request. | +10 |
| **F** | **Spirited Competitor** | Opt in and finish a ranked race or contest. Any placement earns points. | +10 |
| **G** | **Thrill Seeker** | Complete an action or audiovisual activity, such as triggering a chain of effects. | +10 |
| **H** | **Peaceful Soul** | Complete a quiet activity such as tending, feeding, or arranging objects. | +10 |

The highest score determines a single result. If several types share the highest score, the final prompt asks which of the corresponding activities you would most like to do. That choice determines the result. The same prompt applies if all scores are zero.

**Build status.** The public build includes the six-world route and closes with an animated view of the ring. The journey-wide score comparison and player-type result screen are planned features.

## Run Locally

From the repository root, run `python3 -m http.server 5188 --bind 127.0.0.1` and open [localhost:5188](http://127.0.0.1:5188/). The game runs directly in the browser with the bundled Three.js library. Run `npm test` to execute the automated checks.
