[**Play The Unnamed Realm**](https://fengziqian0206.github.io/NaiLong/)

# The Unnamed Realm｜未名之境

## About the Game

Discover your player type in **The Unnamed Realm**, a browser-based exploration platformer. Guide a nameless traveler around a painted ring and explore its six worlds at your own pace. You choose which paths to investigate, whom to help, and which challenges to take on.

At the end, you receive a bilingual report on your adventure. A constellation chart shows how the optional activities you completed shaped your scores across eight play styles, and your player profile describes the play style you gravitated toward.

| Journey Finale | The Six Worlds |
| --- | --- |
| <img src="artifacts/gameplay.gif" width="440" alt="The traveler reaches the final gate. Lines extend into the ring and reveal the player report."> | <img src="artifacts/screenshots/six-worlds.webp" width="440" alt="Panoramic maps of Home, School, Amusement Park, Work District, Community, and Garden."> |

## Team and Contributions

| Team member | Contributions |
| --- | --- |
| **Ziqian Feng**<br>冯子乾 | Overall game development lead. Built the circular world map and the character movement system. |
| **Wensi Ouyang**<br>欧阳文思 | Game planning, gameplay interactions for Worlds 1–2, and game asset design. Wrote in-game copy and maintained project documentation and progress records. |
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
| **5. Community** | Listen to memories at the old station, share tea with a neighbor, or play notes on the square's music board. |
| **6. Garden** | Run to the ribbon with a fellow traveler, use reflections to form a bridge, or arrange a bench, planter, and lamp in a private courtyard. |

### In-Game Screenshots

| School · Help a transfer student | Amusement Park · Watch a puppet show |
| --- | --- |
| ![A bilingual choice to walk a transfer student to the classroom](artifacts/screenshots/school-escort.webp) | ![An illuminated puppet performing at the Moon Puppet Theatre](artifacts/screenshots/amusement-park.webp) |
| **Community · Listen to the old station** | **Garden · Arrange a courtyard** |
| ![The old station memory interaction overlooking the train platform](artifacts/screenshots/community-station.webp) | ![The courtyard activity with a bench, planter, and lamp](artifacts/screenshots/garden-courtyard.webp) |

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

The game records optional objectives across eight play styles. Each completed objective counts once. For each style, the proportion of completed objectives becomes a score out of **20**, so styles with different numbers of objectives can be compared.

| Player type | Example activity |
| --- | --- |
| **Curious Explorer** | Find a key and open an optional door. |
| **Imaginative Dreamer** | Watch the complete puppet show or listen to the old station's memories. |
| **Determined Challenger** | Get past the falling books or restore a bridge. |
| **Goal-Driven Collector** | Collect school badges or complete a set of work gear. |
| **Caring Companion** | Walk the transfer student to class or share tea with a neighbor. |
| **Spirited Competitor** | Win the school footrace or the kart race. |
| **Seeker of Fresh Experiences** | Launch fireworks or play notes on the community music board. |
| **Peaceful Soul** | Tend to flowers, fish by the lake, or arrange the garden courtyard. |

The highest score determines the result. Ties appear as a hybrid result with arrows to browse the tied types.

![The Caring Companion result with bilingual labels and the eight scores shown inside the painted world ring](artifacts/screenshots/journey-results.webp)

### Player Gallery

![All eight bilingual player profiles in the in-game Player Gallery, each with its own illustrated character portrait](artifacts/screenshots/player-gallery.webp)

## Run Locally

From the repository root, run `python3 -m http.server 5188 --bind 127.0.0.1` and open [localhost:5188](http://127.0.0.1:5188/). The game runs directly in the browser with the bundled Three.js library. Run `npm test` to execute the automated checks.
