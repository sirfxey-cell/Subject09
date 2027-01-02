# Credits

The same list, in full, runs at the end of the game.

**Ozvyrn is made by BADGORILLA, owner of Veltrix Studios**: creator, director and lead designer; game design, story and
writing; every game mode; monsters, faces and jumpscares; maps and levels; art direction, sound direction and music;
programming, multiplayer and VR; testing and community.

## Sound effects

Most sound effects in `sfx/` come from **"Oculus Audio Pack 01"** by Oculus VR, LLC
(https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/), licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Files were renamed, cut to length and
converted to mono MP3 for this game.

Creature growls, roars, grunts and breaths (`growl*`, `roar*`, `grunt*`, `breath*`) are by
**rubberduck** from OpenGameArt ("80 CC0 creature SFX" and "80 CC0 RPG SFX"), released under
[CC0](https://creativecommons.org/publicdomain/zero/1.0/).

`bigroar.mp3` is a new mix made for this game: an Oculus Audio Pack giant scream layered with
rubberduck roars and growls, pitched down, mixed together and faded out. `rumble1.mp3` is a cut of
the Oculus Audio Pack subway sound.

## Recorded sound effects (FilmCow)

Gunshots, dry fire, revolver handling, knocks, glitches, key and button clicks, gore, stabs, heartbeats, thuds, static,
hiss, the glass ding (also used for the music box), mouth sounds (muffled talking), the old phone ring and the ventilation
hum, and the hand taps on the floor and walls (`tap*`, `gunshot*`, `dryfire*`, `gunmove*`, `knock*`, `glitch*`, `key*`, `gore*`, `stab*`, `heart1`, `thud*`, `static1`,
`hiss1`, `ding1`, `mouth*`, `phonering1`, `vent1`) are recordings from the **FilmCow Royalty Free Sound Effects Library**
(https://filmcow.itch.io/filmcow-sfx), cut, layered and converted to mono MP3 for this game. The gunshots are new mixes of
FilmCow recordings (a pop and a heavy body fall, pitched down, with echo).

The loud ones (`rarescream`, `scream1`, `scream2`, `screech1`, `screech2`, `creature1`) have no screaming in them any more: they are new
mixes of the recordings credited above (strings, scraped metal, chains, doors, thuds and growls), slowed down and driven hard.

`smile0`, `smile1`, `smile2` and `smile3` are made the same way, from the same recordings (`wh/tools/smile.py`).

`jump1`, `jump2`, `jump3` and `swell1` are made the same way, from the same recordings.

The voices of the monsters and figures (`v_*`) are new mixes made for this game from the recordings credited above: slowed, bent,
ring-modulated and layered. The tool that makes them is `wh/tools/voices.py`.

## Music

The list of music, the old tunes and the instruments they are played on is in `wh/audio/CREDITS.txt`. Every note is a recording of a real instrument: among them the
Salamander Grand Piano by Alexander Holm ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), the music box of the Fluid (R3) SoundFont by Frank Wen (MIT) and
the harmonium of tonejs-instruments by Nicholaus P. Brosowsky ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)). All of them were changed for this game.

## Photographs

The photographs on the walls (`wh/img/prints.jpg`) were drawn for this game with `wh/tools/photos.py`. They show no real place and no real person.

`airvent.mp3` and `rarebreath.mp3` are new mixes made for this game from
CC0 recordings: Ben Burnes ("bb - Fans and Drones", "BB_Retail Therapy Sample Pack", "BB_2HTC Samples Vol 4") and
rubberduck's "80 CC0 creature SFX" / "80 CC0 creature SFX 2" (howl, breaths), found through the free-sfx-library
collection on GitHub. Released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

## Supplied by the game's director

`curse3` (the sound when you insult a monster) is cut from a clip found online, and the six faces in `wh/img/heads.png` and the one in `wh/img/insult2.jpg` (and the five that flash up, in `wh/img/flash5.jpg`, and the teeth in `wh/img/smile.png`) are from pictures found online.
Who made them is not known. If one of them is yours, tell Veltrix Studios and it will be credited or taken out.
`wallchant` is a recording of the plainchant "Dies irae", singers unknown, slowed, reversed and distorted.

## Models, rooms, props and the other monsters

Made for this game by Veltrix Studios.

## Jumpscare head

`models/scare/head.glb` and `models/scare/head_nrm.jpg` are the "Lee Perry-Smith" head scan by Infinite-Realities
(ir-ltd.net), distributed with the three.js examples, licensed under
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Changes for this game: the colour texture
(`models/scare/head_col.jpg`) is repainted (veins, bruising, black eye sockets, a torn mouth, stitches), and in the game a
hole is cut where the mouth is and the lower face is stretched open.

## Speech

`wh/ear/` holds the Vosk speech recognizer (vosk-browser by Ciaran O'Reilly, Vosk by Alpha Cephei) and the model `vosk-model-small-en-us-0.15` by Alpha Cephei, both under the
[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). They run on the player's own device. They are packed here but not changed.
