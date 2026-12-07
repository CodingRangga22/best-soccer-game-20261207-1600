# Sunset Strikers

A 4v4 village football game at sunset, with editable club names, parody star players, and a fire-shot special move. Built for the make.fun bounty "Make the best soccer game".

![Bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)
![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/CodingRangga22/best-soccer-game-20261207-1600/rank.svg)
![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/CodingRangga22/best-soccer-game-20261207-1600/reward.svg)

Bounty page: [best-soccer-game-20261207-1600 on make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600)

## The game

The start menu offers a PLAY button, two club name fields (YOUR CLUB and OPPONENT) that can be clicked and retyped, a difficulty choice (EASY / NORMAL / HARD), a match length (2 x 1.5 MIN by default, or 2 x 3 MIN), and a CONTROLS button that lists every key.

You play SENJA FC, fully manual: teammates hold their formation and nobody chases the ball for you. Control automatically switches to the Senja player nearest the ball, and his parody name floats above the gold triangle that marks him. FAJAR FC plays itself: its nearest player chases loose balls and presses your carrier.

SPACE passes when your team has the ball and sliding-tackles when the opponent has it: the lunge reaches up to 170px, homes in on the carrier, and contact with the carrier or the ball wins it loose, while a miss leaves the slider on the ground for a moment. Clicking passes toward the click. Holding X charges a shot; releasing fires it, and a charging carrier cannot be tackled off the ball.

The BLAZING STRIKE special move: with stamina at 90 or more, charge X to at least 90 percent from long range and release. The game freezes for a second to showcase the shooter by name, then an unstoppable fire shot blasts off and the shooter's stamina drains to zero. Stamina refills quickly when you are not sprinting, and the controlled player's name and charge bar turn orange when the special is armed. Sprinting drains stamina, but charging never does.

Everything else runs itself: throw-ins, corner kicks, and goal kicks are awarded by last touch; goalkeepers dive for shots, catch slow balls, parry hard ones, and distribute what they catch, though nobody can catch a fire ball. A goal shows a banner naming the scorer, shakes the screen, and restarts with a kickoff. The PAUSE button (or P / ESC) opens a pause menu with START, RESTART, and QUIT. The HALF TIME screen shows the score and the goal scorers, the teams swap sides for the second half, and the FULL TIME screen lists the scorers again. Every player carries a random, unique parody name of a famous footballer, and all sound effects are synthesized with WebAudio.

## How to play

Open `game/index.html` in desktop Chrome. No network connection is needed.

- WASD / ARROWS: move; also navigate the menus
- SPACE: pass when your team has the ball; sliding tackle when the opponent has it
- CLICK: pass toward the click; select menu items
- X: hold to charge a shot, release to fire
- SHIFT: sprint
- H, or the KEYS button: open the controls list
- P / ESC, or the PAUSE button: pause menu
- R: play again after full time

Deterministic screenshot scenes are available for judging: open `game/index.html?shot=start`, `?shot=play`, `?shot=goal`, or `?shot=end`.

## File structure

- `game/index.html` - the game page
- `game/src/config.js` - constants: pitch, teams, difficulty, names
- `game/src/input.js` - keyboard and mouse state
- `game/src/audio.js` - synthesized sound effects
- `game/src/world.js` - match state creation and helpers
- `game/src/ai.js` - FAJAR AI and goalkeeper behavior
- `game/src/physics.js` - ball physics, possession, tackles, passes, shots
- `game/src/render.js` - all canvas drawing
- `game/src/shots.js` - deterministic screenshot scenes
- `game/src/main.js` - game loop, menus, and state machine
- `main.ts` - submission entrypoint
- `vendor/makefun-game.ts` - vendored helper for the entrypoint
- `screenshots/` - the four judging screenshots

## License

MIT, see LICENSE.
