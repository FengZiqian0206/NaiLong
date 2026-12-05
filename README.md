[**Play The Unnamed Realm**](https://fengziqian0206.github.io/NaiLong/)

# The Unnamed Realm｜未名之境

## About the Game

Discover your player type in **The Unnamed Realm**, a browser-based exploration platformer. Guide a nameless traveler around a painted ring and explore its six worlds at your own pace. You choose which paths to investigate, whom to help, and which challenges to take on.

At the end, you receive a bilingual report on your adventure. A constellation chart shows how the optional activities you completed shaped your scores across eight play styles, and your player profile describes the play style you gravitated toward.

<img src="artifacts/gameplay.gif" width="440" alt="The traveler reaches the final gate. Lines extend into the ring and reveal the player report.">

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

| World | Activities in the playable build | Scene |
| --- | --- | --- |
| **1. Home** | Gather three fragments to restore a family photo and turn it over to read the bilingual note. Find a key that brings nightfall near the red door, or return the dog's missing bell. | <img src="artifacts/screenshots/world-home.webp" width="360" alt="Home at night, with the red door, family photo frame, and dog."> |
| **2. School** | Walk a transfer student to the classroom, collect star badges to light the display, dodge falling books and climb over the stacks, or challenge a rival to a footrace. | <img src="artifacts/screenshots/world-school.webp" width="360" alt="The School courtyard with classroom doors, star badges, an envelope, and stacks of books."> |
| **3. Amusement Park** | Investigate a door behind a mirror, watch a puppet show, try the kart race, launch fireworks, or take a boat out to fish. | <img src="artifacts/screenshots/world-amusement-park.webp" width="360" alt="The illuminated theatre, Ferris wheel, and lakeside stalls at the amusement park."> |
| **4. Work District** | Collect work gear and try walking on the ceiling, investigate an unnumbered workshop, help a courier sort parcels, restore a freight bridge, or try street volley and a rhythm challenge. | <img src="artifacts/screenshots/world-work-district.webp" width="360" alt="The Work District's red skyline, overhead cables, and staggered platforms."> |
| **5. Community** | Listen to memories at the old station, share tea with a neighbor, or play notes on the square's music board. | <img src="artifacts/screenshots/world-community.webp" width="360" alt="The rainy Community with an old station, a train, and the neighbor's tea table."> |
| **6. Garden** | Run to the ribbon with a fellow traveler, use reflections to form a bridge, or arrange a bench, planter, and lamp in a private courtyard. | <img src="artifacts/screenshots/world-garden.webp" width="360" alt="The Garden's pastel greenhouse, waterfalls, and stone bridge."> |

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

## Player Types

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

| Constellation Results | Player Gallery |
| --- | --- |
| <a href="artifacts/screenshots/journey-results.webp"><img src="artifacts/screenshots/journey-results.webp" width="400" alt="The Caring Companion result with bilingual labels and eight scores inside the painted world ring."></a> | <a href="artifacts/screenshots/player-gallery.webp"><img src="artifacts/screenshots/player-gallery.webp" width="365" alt="All eight bilingual player profiles with their illustrated character portraits."></a> |

## Player-Type Test Logic

Each completed objective counts once toward its category. Every category has a maximum of **20 points**. Categories with four objectives award **5 points** per objective, while categories with three award **20/3 points** per objective. The constellation chart displays all eight scores. The highest score determines the player type. Ties produce a hybrid result with arrows to browse the tied types.

| Category | Objectives in the scoring design | Points per objective |
| --- | --- | --- |
| **Exploration** | Open each of the first three optional doors. The final-scene door is planned for a later version of the assessment. | **20/3** per door |
| **Narrative** | Reassemble the family photo, piece together the letter, watch the full puppet show, and read the memories at the old station sign. | **5** each |
| **Challenge** | Clear the falling-books challenge, use refraction to find the key inside the mirror, restore the freight bridge, and light the bridge over the water. | **5** each |
| **Collection** | Collect all three items in each set. The four sets are clothing, medals, work gear, and gardening gear. | **5** per complete set |
| **Brotherhood** | Return the dog's bell, walk the transfer student to the classroom, and help the courier finish placing the parcels. Helping the old neighbor place the teapot is planned for a later version of the assessment. | **20/3** each |
| **Competition** | Win the school footrace, the kart race, and the street pinball match. A win in the Garden race is planned for a later version of the assessment. | **20/3** per win |
| **Sensation** | Launch the fireworks, hit all eight targets in the resonant-barrel challenge, play at least eight notes at the music station, and light up the final bridge. | **5** each |
| **Leisure** | Water both flowerpots, catch one fish, collect the gardening set and tidy the garden, and change at least one courtyard placement before saving the arrangement. | **5** each |

The playable build also scores the neighbor's tea visit and completion of the cooperative Garden run, so **Brotherhood** and **Competition** currently award **5 points** per objective in the game. A saved courtyard arrangement earns credit regardless of how many placements changed. [Scoring implementation](game/ending-score.js)

## Run Locally

From the repository root, run `python3 -m http.server 5188 --bind 127.0.0.1` and open [localhost:5188](http://127.0.0.1:5188/). The game runs directly in the browser with the bundled Three.js library. Run `npm test` to execute the automated checks.
