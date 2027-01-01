// Every game in the Game Zone: [id, name, emoji, kind, mode]. Small, so the rest of the app can read it without loading the games.
// mode: 'live' = two phones at the same moment, 'own' = has its own two-phone version in lib/games.js.
const ROWS = [
  ['pingpong', 'Ping Pong', '🏓', 'sport', 'live'], ['hockey', 'Air Hockey', '🏒', 'sport', 'live'], ['pool', 'Pool', '🎱', 'sport', 'own'], ['penalty', 'Penalty Kicks', '⚽', 'sport', 'own'],
  ['sumo', 'Sumo', '🤼', 'fight', 'live'], ['spinner', 'Spinner War', '🌀', 'fight', 'live'], ['snakes', 'Snakes', '🐍', 'fight', 'live'], ['racing', 'Slot Cars', '🏎️', 'race', 'live'],
  ['swords', 'Sword Fight', '⚔️', 'fight', 'live'], ['minigolf', 'Mini Golf', '⛳', 'sport', 'own'], ['chess', 'Chess', '♟️', 'board', 'own'], ['tictactoe', 'Tic Tac Toe', '❌', 'board', 'own'],
  ['fourrow', '4 in a Row', '🟡', 'board'], ['ludo', 'Ludo', '🎲', 'board', 'live'], ['carrom', 'Carrom', '🎯', 'board'], ['tanks', 'Tanks', '🪖', 'fight'], ['whack', 'Whack a Mole', '🔨', 'quick'],
  ['basket', 'Basket Ball', '🏀', 'sport'], ['archery', 'Archery', '🏹', 'sport'], ['racingcars', 'Racing Cars', '🚗', 'race'], ['flappy', 'Flappy Jump', '🐤', 'race'], ['beachball', 'Beach Ball', '🏐', 'sport'],
  ['soccerpool', 'Soccer Pool', '⚽', 'sport'], ['slingpuck', 'Sling Puck', '🥏', 'quick'], ['pullrope', 'Pull the Rope', '🪢', 'quick'], ['bowling', 'Bowling', '🎳', 'sport'], ['ladders', 'Snakes and Ladders', '🪜', 'board'],
  ['seabattle', 'Sea Battle', '🚢', 'board'], ['checkers', 'Checkers', '🔴', 'board'], ['handslap', 'Hand Slap', '🖐️', 'quick'], ['hippos', 'Happy Hippos', '🦛', 'quick'], ['hotpotato', 'Hot Potato', '🥔', 'quick'],
  ['crashit', 'Crash It', '💥', 'fight'], ['fruitmerge', 'Fruit Merge', '🍉', 'puzzle'], ['dots', 'Dots and Boxes', '🔲', 'board'], ['pairs', 'Memory', '🧠', 'board'], ['darts', 'Darts', '🎯', 'sport'],
  ['knives', 'Knife Thrower', '🔪', 'quick'], ['cuppong', 'Cup Pong', '🥤', 'sport'], ['roaddodge', 'Road Dodge', '🚧', 'race'], ['chickenjump', 'Chicken Jump', '🐔', 'race'], ['gravityrun', 'Gravity Run', '🙃', 'race'],
  ['animalstack', 'Animal Stack', '🐘', 'quick'], ['sillystack', 'Silly Stack', '🤪', 'quick'], ['frogs', 'Frogs Fight', '🐸', 'fight'], ['brokentiles', 'Broken Tiles', '🧱', 'fight'], ['beaks', 'Frozen Beaks', '🐧', 'sport'],
  ['colorwars', 'Color Wars', '🎨', 'board'], ['reversi', 'Reversi', '⚫', 'board'], ['mancala', 'Mancala', '🫘', 'board'], ['backgammon', 'Backgammon', '🎲', 'board'], ['ultimate', 'Ultimate Tic Tac Toe', '✖️', 'board'],
  ['fiverow', 'Line Them Up', '⭕', 'board'], ['barrier', 'Barrier', '🧱', 'board'], ['yazy', 'Yazy', '🎲', 'board'], ['yazyclassic', 'Yazy Classic', '🎲', 'board'], ['shutbox', 'Shut the Box', '📦', 'board'],
  ['person', 'Guess the Person', '🕵️', 'board'], ['popit', 'Pop It', '🫧', 'board'], ['sudoku', 'Sudoku', '🔢', 'puzzle'], ['solitaire', 'Solitaire', '🃏', 'puzzle'], ['sliding', 'Sliding Puzzle', '🧩', 'puzzle'],
  ['water', 'Water Game', '🧪', 'puzzle'], ['bolts', 'Nuts and Bolts', '🔩', 'puzzle'], ['mazepaint', 'Maze Paint', '🖌️', 'puzzle'], ['traffic', 'Traffic Jam', '🚕', 'puzzle'], ['matchnumbers', 'Matching Numbers', '🔟', 'puzzle'],
  ['triple', 'Triple', '🍓', 'puzzle'], ['pizza', 'Pizza Memory', '🍕', 'puzzle'], ['findmatch', 'Find Match', '🔍', 'puzzle'], ['mathquiz', 'Math Quiz', '➕', 'puzzle'], ['reflexrace', 'Reflex Race', '⚡', 'quick'],
  ['rps', 'Rock Paper Scissors', '✊', 'quick', 'own'], ['sashimi', 'The Last Sashimi', '🍣', 'quick'], ['lightfingers', 'Light Fingers', '🫳', 'quick'], ['money', 'Money Grabber', '💵', 'quick'], ['hammer', 'Hammer Hit', '🔨', 'quick'],
  ['lumber', 'Lumber Jack', '🪓', 'quick'], ['piranha', 'Piranha Rush', '🐟', 'quick'], ['fruitduel', 'Fruit Duel', '🍍', 'quick'], ['stars', 'Star Catcher', '⭐', 'quick'], ['tongues', 'Sticky Tongues', '👅', 'quick'],
  ['fishing', 'Unfair Fishing', '🎣', 'quick'], ['targets', 'Target Practice', '🎯', 'quick'], ['ratrace', 'Rat Race', '🐀', 'race'], ['taxirace', 'Taxi Race', '🚕', 'race'], ['ballrun', 'Ball Run', '💎', 'race'],
  ['stampede', 'Stampede', '🐂', 'race'], ['spikes', 'Spike Attacks', '🔺', 'race'], ['wheelie', 'Wheelie', '🏍️', 'race'], ['bamboo', 'Shuriken Bamboo', '🎋', 'quick'], ['swordthrow', 'Sword Thrower', '🗡️', 'fight'],
  ['paper', 'Throw', '🗑️', 'sport'], ['golf', 'Golf', '🏌️', 'sport'], ['cornhole', 'Cornhole', '🌽', 'sport'], ['birds', 'Happy Birds', '🐦', 'quick'], ['golffootball', 'Golf Football', '🚩', 'sport'],
  ['crabvolley', 'Crabby Volley', '🦀', 'sport'], ['ballparty', 'Ball Party', '🔵', 'sport'], ['pinball', 'Pinball', '🕹️', 'quick'], ['brickblast', 'Brick Blast', '🧱', 'quick'], ['robots', 'Robot Arena', '🤖', 'fight'],
  ['dung', 'Dung Battle', '🪲', 'fight'], ['festival', 'Explosive Festival', '🧨', 'fight'], ['siege', 'Fatal Siege', '🏰', 'fight'], ['cannons', 'Cannon Duel', '💣', 'fight'], ['ships', 'Ship Battle', '⛵', 'fight'],
  ['guardthief', 'Guard and Thief', '👮', 'fight'], ['wrestle', 'Wrestle', '💪', 'fight']
];
export const GAMES = ROWS.map(([id, title, emoji, kind, mode = 'live']) => ({ id, title, emoji, kind, mode }));
export const KINDS = [['all', 'All'], ['board', 'Board'], ['quick', 'Quick hands'], ['sport', 'Sports'], ['race', 'Race'], ['fight', 'Fight'], ['puzzle', 'Puzzle']];
// The old Ludo Race keeps the name 'ludo' inside saved games, so the big Ludo has its own there.
export const liveType = (id) => (id === 'ludo' ? 'ludoboard' : id);
export const LIVE_GAMES = GAMES.filter((g) => g.mode === 'live').map((g) => ({ ...g, type: liveType(g.id) }));
