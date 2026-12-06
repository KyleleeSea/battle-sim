'use strict';
// Unit roster, AI, poses and combat. Everything here runs inside the deterministic simulation:
// use R()/RR() and dsin/dcos, never Math.random, Math.sin or Math.hypot.

const TYPES = {
  peasant:   { name: 'Peasant', cost: 50, hp: 60, S: 1, speed: 60, reach: 34, dmg: 14, cd: 1.1, knock: 240, style: 'thrust', anim: 0.6, weapon: 'fork', hat: 'straw', block: 0,
               blurb: 'Brought a pitchfork. Brought nothing else.' },
  squire:    { name: 'Squire', cost: 100, hp: 120, S: 1, speed: 52, reach: 32, dmg: 22, cd: 1.0, knock: 260, style: 'chop', anim: 0.55, weapon: 'sword', hat: 'helm', block: 0.35, shield: 'kite',
               blurb: 'Sword, shield and a strong sense of duty.' },
  hoplite:   { name: 'Hoplite', cost: 180, hp: 150, S: 1.05, speed: 46, reach: 56, dmg: 26, cd: 1.3, knock: 300, style: 'thrust', anim: 0.65, weapon: 'spear', hat: 'crest', block: 0.45, shield: 'round',
               blurb: 'Long spear, big shield. Blocks most blows from the front.' },
  berserker: { name: 'Berserker', cost: 260, hp: 230, S: 1.1, speed: 95, reach: 32, dmg: 21, cd: 0.42, knock: 260, style: 'dual', anim: 0.38, weapon: 'axe', hat: 'horns', block: 0,
               blurb: 'Two axes, no plan, very fast.' },
  archer:    { name: 'Archer', cost: 140, hp: 50, S: 0.95, speed: 52, range: 430, dmg: 26, cd: 2.2, knock: 160, style: 'bow', anim: 1.1, weapon: 'bow', hat: 'hood', block: 0,
               blurb: 'Lobs arrows at whoever is nearest.' },
  thrower:   { name: 'Stone Thrower', cost: 300, hp: 90, S: 1.05, speed: 46, range: 380, dmg: 55, cd: 3.8, knock: 900, style: 'throw', anim: 1.3, weapon: 'none', hat: 'band', block: 0,
               blurb: 'Throws boulders. The boulders keep rolling.' },
  wizard:    { name: 'Wizard', cost: 450, hp: 70, S: 1, speed: 44, range: 330, dmg: 60, cd: 3.4, knock: 1000, style: 'cast', anim: 1.2, weapon: 'staff', hat: 'wizard', block: 0,
               blurb: 'Fireballs knock everyone flat, friends included.' },
  giant:     { name: 'Giant', cost: 1200, hp: 1600, S: 2.3, speed: 34, reach: 62, dmg: 110, cd: 1.9, knock: 1100, style: 'punch', anim: 0.9, weapon: 'none', hat: 'giant', block: 0, aoe: true,
               blurb: 'Punches whole squads into the sky.' },
};
Object.assign(TYPES, {
  knight:    { name: 'Knight', cost: 400, hp: 420, S: 1.1, speed: 40, reach: 38, dmg: 40, cd: 1.4, knock: 420, style: 'chop', anim: 0.6, weapon: 'greatsword', hat: 'knight', block: 0.4, shield: 'kite', heavy: 1.6,
               blurb: 'Plate armour head to toe. Slow, stubborn and hard to topple.' },
  ninja:     { name: 'Ninja', cost: 350, hp: 170, S: 0.95, speed: 130, reach: 30, dmg: 42, cd: 0.5, knock: 200, style: 'dual', anim: 0.32, weapon: 'katana', hat: 'ninja', block: 0, dodge: 0.5,
               blurb: 'Dodges half of all blows and cuts very fast.' },
  musketeer: { name: 'Musketeer', cost: 220, hp: 60, S: 1, speed: 48, range: 440, dmg: 60, cd: 5, knock: 520, style: 'gun', anim: 1.0, weapon: 'musket', hat: 'tricorn', block: 0,
               blurb: 'One loud, accurate shot, then a long reload.' },
  bomber:    { name: 'Bomber', cost: 160, hp: 70, S: 0.95, speed: 105, reach: 24, dmg: 160, cd: 1, knock: 1300, style: 'bomb', anim: 0.45, weapon: 'bomb', hat: 'aviator', block: 0,
               blurb: 'Runs at the enemy and explodes, or explodes when killed. Friends included.' },
  healer:    { name: 'Healer', cost: 200, hp: 80, S: 0.95, speed: 50, range: 240, heal: 30, dmg: 0, cd: 1.6, knock: 0, style: 'heal', anim: 0.7, weapon: 'staff', hat: 'halo', block: 0,
               blurb: 'Patches up hurt allies. Cannot fight back.' },
  storm:     { name: 'Storm Caller', cost: 500, hp: 75, S: 1, speed: 44, range: 360, dmg: 45, cd: 3.0, knock: 380, style: 'cast', anim: 1.0, weapon: 'staff', hat: 'storm', block: 0, chain: 4,
               blurb: 'Lightning that jumps between up to four enemies.' },
  sumo:      { name: 'Sumo', cost: 600, hp: 700, S: 1.5, speed: 40, reach: 40, dmg: 35, cd: 1.5, knock: 950, style: 'shove', anim: 0.7, weapon: 'none', hat: 'sumo', block: 0, aoe: true, fat: 1.6, heavy: 2,
               blurb: 'Belly-shoves everything in front of it.' },
});
Object.assign(TYPES, {
  squirrel:  { name: 'Squirrel', cost: 25, hp: 28, S: 0.6, speed: 120, reach: 18, dmg: 8, cd: 0.7, knock: 160, style: 'pounce', anim: 0.5, weapon: 'none', hat: 'squirrel', block: 0, dodge: 0.25,
               blurb: 'Tiny, fast and furious. Pounces in swarms.' },
  lebron:    { name: 'LeBron James', cost: 1000, hp: 850, S: 1.35, speed: 70, range: 380, dmg: 55, cd: 1.3, knock: 750, style: 'hoops', anim: 0.8, weapon: 'none', hat: 'lebron', block: 0, heavy: 1.3,
               blurb: 'The King. Bouncing basketballs from range, slam dunks up close.' },
  // Stand-in shown for an online opponent's units until the battle starts. Never placed or fought with.
  mystery:   { name: 'Hidden unit', cost: 0, hp: 1, S: 1, speed: 0, reach: 1, dmg: 0, cd: 99, knock: 0, style: 'none', anim: 1, weapon: 'none', hat: 'mystery', block: 0, blurb: '' },
});
Object.assign(TYPES, {
  chicken:    { name: 'Chicken', cost: 10, hp: 14, S: 0.45, speed: 110, reach: 12, dmg: 4, cd: 0.6, knock: 80, style: 'pounce', anim: 0.45, weapon: 'none', hat: 'chicken', block: 0, dodge: 0.2,
                blurb: 'Pecks ankles. Witches turn people into these.' },
  grandma:    { name: 'Grandma', cost: 120, hp: 160, S: 0.85, speed: 45, reach: 28, dmg: 20, cd: 0.9, knock: 380, style: 'chop', anim: 0.5, weapon: 'pin', hat: 'granny', block: 0,
                blurb: 'Rolling pin. Has never once lost an argument.' },
  fishmonger: { name: 'Fishmonger', cost: 150, hp: 130, S: 1.05, speed: 50, reach: 34, dmg: 18, cd: 1.1, knock: 700, style: 'chop', anim: 0.55, weapon: 'fish', hat: 'cap', block: 0,
                blurb: 'Slaps people with a fish. They fly a surprising distance.' },
  jester:     { name: 'Jester', cost: 160, hp: 70, S: 0.95, speed: 60, range: 300, dmg: 6, cd: 2.4, knock: 120, style: 'lob', proj: 'pie', anim: 0.8, weapon: 'pie', hat: 'jester', block: 0,
                blurb: 'Cream pies to the face. Targets stagger about, blinded.' },
  bard:       { name: 'Bard', cost: 180, hp: 80, S: 1, speed: 48, auraR: 170, dmg: 0, cd: 3, knock: 0, style: 'aura', aura: 'inspire', support: true, anim: 0.9, weapon: 'lute', hat: 'feather', block: 0,
                blurb: 'Plays a jaunty tune. Nearby allies fight and run faster.' },
  disco:      { name: 'Disco Dancer', cost: 280, hp: 120, S: 1, speed: 55, reach: 70, auraR: 120, dmg: 0, cd: 3.5, knock: 0, style: 'aura', aura: 'disco', anim: 0.9, weapon: 'none', hat: 'afro', block: 0,
                blurb: 'Every enemy nearby has to stop and dance.' },
  scarecrow:  { name: 'Scarecrow', cost: 140, hp: 320, S: 1.1, speed: 32, reach: 30, dmg: 6, cd: 1.2, knock: 150, style: 'punch', anim: 0.8, weapon: 'none', hat: 'scarecrow', block: 0, taunt: true,
                blurb: 'Enemies cannot resist attacking it. Mostly straw.' },
  cupid:      { name: 'Cupid', cost: 260, hp: 50, S: 0.8, speed: 60, range: 380, dmg: 4, cd: 3, knock: 60, style: 'bow', proj: 'heart', anim: 1.0, weapon: 'bow', hat: 'cupid', block: 0,
                blurb: 'Love arrows make enemies switch sides for six seconds.' },
  witch:      { name: 'Witch', cost: 400, hp: 70, S: 0.95, speed: 46, range: 320, dmg: 0, cd: 4.5, knock: 0, style: 'cast', proj: 'hex', anim: 1.0, weapon: 'broom', hat: 'witch', block: 0,
                blurb: 'Turns enemies into chickens. Yes, even giants.' },
  monkey:     { name: 'Monkey', cost: 120, hp: 60, S: 0.75, speed: 85, range: 260, dmg: 0, cd: 2.0, knock: 0, style: 'lob', proj: 'peel', anim: 0.7, weapon: 'banana', hat: 'monkey', block: 0, dodge: 0.2,
                blurb: 'Throws banana peels. Whoever steps on one goes flying.' },
  pirate:     { name: 'Pirate', cost: 280, hp: 110, S: 1.05, speed: 50, range: 360, dmg: 50, cd: 3.5, knock: 800, style: 'gun', proj: 'cannon', anim: 1.0, weapon: 'blunderbuss', hat: 'pirate', block: 0,
                blurb: 'A hand cannon loaded with actual cannonballs.' },
  robot:      { name: 'Robot', cost: 350, hp: 200, S: 1.1, speed: 42, range: 340, dmg: 22, cd: 1.0, knock: 200, style: 'laser', anim: 0.5, weapon: 'none', hat: 'robot', block: 0, heavy: 1.4,
                blurb: 'Beep. Fires a laser that never misses. Boop.' },
  treant:     { name: 'Treant', cost: 900, hp: 1100, S: 1.9, speed: 28, reach: 50, dmg: 70, cd: 2.2, knock: 900, style: 'punch', anim: 1.0, weapon: 'none', hat: 'treant', block: 0, aoe: true, fat: 1.2, heavy: 1.5,
                blurb: 'A grumpy old oak. Swats whole rows aside.' },
});
Object.assign(TYPES, {
  fish:       { name: 'Fish', cost: 350, hp: 320, S: 1.1, speed: 50, range: 220, dmg: 0, cd: 4, knock: 0, style: 'summon', summon: 'minnow', anim: 0.8, weapon: 'none', hat: 'crown', block: 0, body: 'fish',
                blurb: 'A large, determined fish. Summons more fish.' },
  minnow:     { name: 'Little Fish', cost: 0, hp: 26, S: 0.5, speed: 120, reach: 12, dmg: 10, cd: 0.6, knock: 90, style: 'pounce', anim: 0.45, weapon: 'none', hat: 'none', block: 0, body: 'fish',
                blurb: 'Summoned by a Fish.' },
  djkhaled:   { name: 'DJ Khaled', cost: 500, hp: 160, S: 1.15, speed: 46, auraR: 180, dmg: 0, cd: 2.5, knock: 0, style: 'aura', aura: 'anotherone', support: true, anim: 0.9, weapon: 'mic', hat: 'dj', block: 0, fat: 1.2,
                blurb: 'Another one. Pumps up nearby allies and clones one every other song.' },
  miner:      { name: 'Miner', cost: 250, hp: 140, S: 1, speed: 55, reach: 30, dmg: 28, cd: 1.0, knock: 300, style: 'chop', anim: 0.55, weapon: 'pickaxe', hat: 'miner', block: 0, burrow: true,
                blurb: 'Tunnels under the battlefield and pops up behind enemy lines.' },
  megaknight: { name: 'Mega Knight', cost: 700, hp: 900, S: 1.5, speed: 40, reach: 40, dmg: 70, cd: 1.6, knock: 600, style: 'punch', anim: 0.8, weapon: 'mace', hat: 'megaknight', block: 0, aoe: true, fat: 1.35, heavy: 1.8, leap: true,
                blurb: 'Leaps onto crowds from a distance and lands like a meteor.' },
  hogrider:   { name: 'Hog Rider', cost: 230, hp: 200, S: 1, speed: 170, reach: 34, dmg: 34, cd: 0.9, knock: 450, style: 'chop', anim: 0.5, weapon: 'hammer', hat: 'hogrider', block: 0, mount: true,
                blurb: 'Hog Riderrrr! Very fast, very loud, has a hammer.' },
  dragon:     { name: 'Dragon', cost: 1100, hp: 1000, S: 1.6, speed: 60, range: 170, dmg: 55, cd: 3, knock: 160, style: 'breath', anim: 0.6, weapon: 'none', hat: 'ricehat', block: 0, body: 'dragon', heavy: 1.5,
                blurb: 'A long, lucky dragon in a rice hat. Breathes fire in a wide cone.' },
  databrick:  { name: 'Databrick', cost: 200, hp: 700, S: 1, speed: 40, reach: 22, dmg: 40, cd: 1.6, knock: 700, style: 'pounce', anim: 0.6, weapon: 'none', hat: 'none', block: 0, body: 'brick', heavy: 3,
                blurb: 'A brick. Hops over and lands on people. Very hard to break.' },
  ultraman:   { name: 'Ultraman', cost: 1800, hp: 2400, S: 4.5, speed: 75, range: 450, dmg: 120, cd: 5, knock: 700, style: 'specium', anim: 1.2, weapon: 'none', hat: 'ultraman', block: 0, stomp: true, colossal: true,
                blurb: 'A giant of light, twice a Giant\u2019s height. Stomps enemies underfoot and fires the Specium Ray.' },
});
Object.assign(TYPES, {
  kendrick:   { name: 'Kendrick Lamar', cost: 450, hp: 160, S: 1, speed: 52, range: 400, dmg: 32, cd: 1.8, knock: 260, style: 'rap', proj: 'wave', anim: 0.7, weapon: 'mic', hat: 'kendrick', block: 0, bonusVs: 'drake',
                blurb: 'Sound waves that cut through a whole line. Hits Drake twice as hard.' },
  drake:      { name: 'Drake', cost: 400, hp: 160, S: 1.05, speed: 50, range: 300, dmg: 0, cd: 2.2, knock: 0, style: 'lob', proj: 'cash', anim: 0.8, weapon: 'cash', hat: 'drake', block: 0, fat: 1.15,
                blurb: 'Makes it rain. Enemies hit by cash stop to pick it up.' },
  paak:       { name: 'Anderson .Paak', cost: 380, hp: 170, S: 1, speed: 55, reach: 60, auraR: 110, dmg: 25, cd: 2.5, knock: 450, style: 'aura', aura: 'drum', anim: 0.6, weapon: 'sticks', hat: 'paak', block: 0,
                blurb: 'Drums so hard the shockwaves knock everyone nearby over.' },
  nicki:      { name: 'Nicki Minaj', cost: 500, hp: 150, S: 1, speed: 52, reach: 120, dmg: 40, cd: 3, knock: 900, style: 'aura', aura: 'bass', anim: 0.7, weapon: 'mic', hat: 'nicki', block: 0,
                blurb: 'Super Bass: a blast that sends everyone in front of her flying.' },
  augustine:  { name: 'St. Augustine', cost: 450, hp: 150, S: 1, speed: 44, auraR: 160, healAura: 15, dmg: 0, cd: 3.5, knock: 0, style: 'aura', aura: 'heal', support: true, anim: 0.9, weapon: 'crozier', hat: 'mitre', block: 0,
                blurb: 'City of God: heals every ally around him at once.' },
  luther:     { name: 'Martin Luther', cost: 300, hp: 380, S: 1.05, speed: 42, reach: 34, dmg: 30, cd: 1.2, knock: 380, style: 'chop', anim: 0.55, weapon: 'hammer', hat: 'luther', block: 0, heavy: 5, steadfast: true,
                blurb: 'Here I stand: he cannot be knocked off his feet. Nails his point home with a hammer.' },
  bonhoeffer: { name: 'Dietrich Bonhoeffer', cost: 350, hp: 170, S: 1, speed: 46, auraR: 150, dmg: 0, cd: 1, knock: 0, style: 'aura', aura: 'ward', support: true, anim: 0.5, weapon: 'none', hat: 'bonhoeffer', block: 0,
                blurb: 'Stands firm beside his friends: allies near him take a third less damage.' },
  mlk:        { name: 'Martin Luther King Jr.', cost: 600, hp: 220, S: 1, speed: 46, auraR: 200, dmg: 0, cd: 3, knock: 0, style: 'aura', aura: 'dream', support: true, anim: 1, weapon: 'none', hat: 'mlk', block: 0,
                blurb: 'Never strikes a blow. His speech inspires allies and makes nearby enemies lay down their arms.' },
  pastorhans: { name: 'Pastor Hans', cost: 500, hp: 160, S: 1, speed: 46, auraR: 150, dmg: 0, cd: 4, knock: 0, style: 'aura', aura: 'revive', support: true, revives: 5, anim: 1, weapon: 'none', hat: 'pastor', block: 0,
                blurb: 'Prays over fallen allies and gets them back on their feet, up to five times.' },
  tung:       { name: 'Tung Tung Tung Sahur', cost: 220, hp: 260, S: 1.1, speed: 55, reach: 34, dmg: 34, cd: 1.0, knock: 650, style: 'chop', anim: 0.5, weapon: 'bat', hat: 'none', block: 0, body: 'log',
                blurb: 'Tung tung tung tung tung tung tung tung tung sahur. Hits home runs with people.' },
});
Object.assign(TYPES, {
  elon:       { name: 'Elon Musk', cost: 450, hp: 170, S: 1.05, speed: 50, range: 420, dmg: 75, cd: 2.8, knock: 700, style: 'throw', proj: 'rocket', anim: 1.1, weapon: 'none', hat: 'elon', block: 0, rud: 0.1,
                blurb: 'Launches rockets at the enemy. About one in ten blows up on the launch pad.' },
  zuck:       { name: 'Mark Zuckerberg', cost: 300, hp: 220, S: 1, speed: 52, reach: 70, dmg: 22, cd: 1.2, knock: 380, style: 'tongue', anim: 0.7, weapon: 'none', hat: 'zuck', block: 0,
                blurb: 'Definitely not a lizard. Grabs enemies with a very long tongue and reels them in.' },
  jensen:     { name: 'Jensen Huang', cost: 450, hp: 170, S: 1, speed: 48, auraR: 170, dmg: 0, cd: 2.5, knock: 0, style: 'aura', aura: 'gpu', support: true, anim: 0.8, weapon: 'gpu', hat: 'jensen', block: 0,
                blurb: 'The more you buy, the more you save: nearby allies hit 50% harder.' },
  spy:        { name: 'Corporate Spy', cost: 260, hp: 90, S: 0.95, speed: 70, reach: 26, dmg: 60, cd: 1.1, knock: 250, style: 'thrust', anim: 0.45, weapon: 'dagger', hat: 'spy', block: 0, stealth: true,
                blurb: 'Disguised as the enemy until it strikes. Goes straight for the most expensive target.' },
  altman:     { name: 'Sam Altman', cost: 350, hp: 140, S: 1, speed: 52, range: 360, dmg: 18, cd: 0.9, knock: 120, style: 'rap', proj: 'token', anim: 0.5, weapon: 'none', hat: 'altman', block: 0, rehire: 4,
                blurb: 'Fired, then rehired: the first time he goes down, he is back four seconds later.' },
  swe:        { name: 'Software Engineer', cost: 300, hp: 100, S: 1, speed: 48, range: 260, dmg: 0, cd: 6, knock: 0, style: 'summon', summon: 'minibot', summonN: 1, summonMax: 3, anim: 1, weapon: 'laptop', hat: 'swe', block: 0,
                blurb: 'Writes bots that fight for him and ships one every few seconds, up to three.' },
  minibot:    { name: 'Bot', cost: 0, hp: 45, S: 0.6, speed: 60, range: 220, dmg: 9, cd: 1.0, knock: 80, style: 'laser', anim: 0.5, weapon: 'none', hat: 'robot', block: 0,
                blurb: 'Written by a Software Engineer.' },
  oncall:     { name: 'On-call Engineer', cost: 200, hp: 170, S: 1, speed: 75, reach: 30, dmg: 30, cd: 0.6, knock: 300, style: 'chop', anim: 0.4, weapon: 'laptop', hat: 'oncall', block: 0, pager: true,
                blurb: 'Fights fast on three hours of sleep, but stops every few seconds to answer the pager.' },
  armadillo:  { name: 'Giant Armadillo', cost: 650, hp: 900, S: 1.8, speed: 38, reach: 40, dmg: 40, cd: 1.4, knock: 500, style: 'shove', anim: 0.7, weapon: 'none', hat: 'none', block: 0, body: 'armadillo', heavy: 2, leap: true, leapFlight: 0.5, slam: 120,
                blurb: 'Curls into an armoured ball and bowls through crowds.' },
  bigbird:    { name: 'Big Bird', cost: 550, hp: 700, S: 2.2, speed: 44, reach: 50, dmg: 30, cd: 1.6, knock: 800, style: 'shove', anim: 0.7, weapon: 'none', hat: 'bigbird', block: 0, aoe: true, fat: 1.25,
                blurb: 'Eight feet of friendly yellow bird. Flaps everyone out of the way.' },
  nathan:     { name: 'Nathan Fielder', cost: 300, hp: 120, S: 1, speed: 50, reach: 28, dmg: 10, cd: 1.2, knock: 150, style: 'punch', anim: 0.6, weapon: 'none', hat: 'nathan', block: 0, actors: 2,
                blurb: 'Hires actors to play himself. Enemies go after the actors.' },
  actor:      { name: 'Actor', cost: 0, hp: 70, S: 1, speed: 50, reach: 28, dmg: 6, cd: 1.4, knock: 100, style: 'punch', anim: 0.6, weapon: 'none', hat: 'nathan', block: 0, taunt: true,
                blurb: 'Playing Nathan Fielder.' },
  holmes:     { name: 'Elizabeth Holmes', cost: 150, hp: 110, S: 0.95, speed: 46, auraR: 150, healAura: 1, dmg: 0, cd: 2.5, knock: 0, style: 'aura', aura: 'edison', support: true, anim: 0.8, weapon: 'edison', hat: 'holmes', block: 0,
                blurb: 'Runs blood tests on her allies with the Edison. The results look amazing. (They heal 1 HP.)' },
});
Object.assign(TYPES, {
  duck:       { name: 'Duck', cost: 4000, hp: 5000, S: 1, speed: 75, reach: 100, auraR: 190, dmg: 200, cd: 2, knock: 1400, style: 'aura', aura: 'quack', anim: 0.6, weapon: 'none', hat: 'none', block: 0, body: 'duck', heavy: 8, steadfast: true, leap: true, leapMax: 480, leapFlight: 0.9, slam: 260,
                blurb: 'Do not underestimate the duck. Its QUACK flattens everything nearby, and nothing can knock it over.' },
  squirrelking: { name: 'Squirrel King', cost: 800, hp: 700, S: 1.7, speed: 50, range: 220, dmg: 0, cd: 3.2, knock: 0, style: 'summon', summon: 'squirrel', summonN: 5, summonMax: 20, anim: 0.8, weapon: 'none', hat: 'squirrelking', block: 0,
                blurb: 'Ruler of all squirrels. Summons his subjects five at a time, up to twenty, and his royal decrees make them fight twice as hard.' },
  minion:     { name: 'Minion', cost: 35, hp: 45, S: 0.7, speed: 70, reach: 22, dmg: 12, cd: 0.6, knock: 150, style: 'punch', anim: 0.5, weapon: 'none', hat: 'none', block: 0, body: 'minion', dodge: 0.15,
                blurb: 'Small, yellow and enthusiastic. Best in large numbers.' },
  gru:        { name: 'Gru', cost: 600, hp: 260, S: 1.1, speed: 46, range: 380, dmg: 30, cd: 2.2, knock: 100, style: 'gun', proj: 'freeze', anim: 0.9, weapon: 'freezeray', hat: 'gru', block: 0, minions: 6,
                blurb: 'Freezes enemies solid with his freeze ray, and brings six Minions.' },
  joseph:     { name: 'Joseph Joestar', cost: 450, hp: 200, S: 1, speed: 58, range: 280, dmg: 16, cd: 1.6, knock: 220, style: 'throw', proj: 'clacker', volley: 3, anim: 0.8, weapon: 'none', hat: 'joseph', block: 0, dodge: 0.4, flee: true,
                blurb: 'Your next line is: "he dodges a lot." Throws clacker volleys, and when hurt, runs away and breathes his health back.' },
  jotaro:     { name: 'Jotaro Kujo', cost: 700, hp: 320, S: 1.05, speed: 46, reach: 55, dmg: 12, cd: 2.4, knock: 900, style: 'barrage', stand: '#8a5ad8', cry: 'ora', anim: 1.1, weapon: 'none', hat: 'jotaro', block: 0,
                blurb: 'Star Platinum: a stand that throws a barrage of punches. ORA ORA ORA!' },
  dio:        { name: 'DIO', cost: 1200, hp: 600, S: 1.05, speed: 50, reach: 55, dmg: 15, cd: 2.4, knock: 900, style: 'barrage', stand: '#f4c542', cry: 'muda', anim: 1.1, weapon: 'none', hat: 'dio', block: 0, timeStop: true, roller: true,
                blurb: 'ZA WARUDO stops time for every enemy, then MUDA MUDA, then a road roller from the sky.' },
  naruto:     { name: 'Naruto', cost: 650, hp: 280, S: 1, speed: 72, reach: 34, dmg: 140, cd: 2.2, knock: 1000, style: 'rasengan', anim: 0.75, weapon: 'none', hat: 'naruto', block: 0, clones: 4,
                blurb: 'Shadow Clone Jutsu brings four clones that vanish when hit. Finishes with a Rasengan.' },
  titan:      { name: 'Titan', cost: 900, hp: 1500, S: 2.6, speed: 32, reach: 50, dmg: 70, cd: 2.4, knock: 600, style: 'grab', anim: 1.4, weapon: 'none', hat: 'titan', block: 0, heavy: 1.2, fat: 1.1, titan: true,
                blurb: 'A mindless Titan with a wide, empty grin. Grabs whoever is nearest and hurls them across the field. Weak spot: the back of the neck.' },
  scout:      { name: 'Scout', cost: 220, hp: 100, S: 1, speed: 58, reach: 34, dmg: 28, cd: 0.9, knock: 200, style: 'dual', anim: 0.5, weapon: 'blades', hat: 'scout', block: 0, dodge: 0.2,
                leap: true, leapMax: 380, leapFlight: 0.6, slam: 30, slamR: 45, odm: true, slayer: 3,
                blurb: 'Survey Corps. Zips through the air on ODM gear and goes for the back of the neck: triple damage against Titans.' },
  eren:       { name: 'Eren Yeager', cost: 1100, hp: 150, S: 1, speed: 60, reach: 34, dmg: 26, cd: 0.9, knock: 220, style: 'dual', anim: 0.5, weapon: 'blades', hat: 'eren', block: 0, dodge: 0.2,
                leap: true, leapMax: 380, leapFlight: 0.6, slam: 30, slamR: 45, odm: true, slayer: 3, shift: 'attacktitan',
                blurb: 'Fights as a Scout until he is hurt or the enemy gets close. Then lightning strikes, and he becomes the Attack Titan.' },
  attacktitan: { name: 'Attack Titan', cost: 0, hp: 1800, S: 2.7, speed: 46, reach: 56, dmg: 85, cd: 1.3, knock: 900, style: 'punch', anim: 0.8, weapon: 'none', hat: 'attacktitan', block: 0, heavy: 1.3, aoe: true, titan: true,
                blurb: 'Eren, fifteen metres tall and furious.' },
  gpu:        { name: 'GPU', cost: 550, hp: 220, S: 1, speed: 40, range: 340, dmg: 24, cd: 1.5, knock: 150, style: 'laser', anim: 0.5, weapon: 'none', hat: 'none', block: 0, body: 'gpu', heavy: 1.5,
                chain: 3, overheat: 6, overclockable: true,
                blurb: 'A literal graphics card. Ray-traced beams bounce between enemies. Runs hot: every six shots it stops to cool down. Fires faster next to Jensen.' },
  narutoclone: { name: 'Shadow Clone', cost: 0, hp: 50, S: 1, speed: 72, reach: 30, dmg: 22, cd: 0.9, knock: 250, style: 'punch', anim: 0.5, weapon: 'none', hat: 'naruto', block: 0, poof: true,
                blurb: 'A shadow clone. Vanishes in a puff of smoke.' },
});
TYPES.giant.fat = 1.15;
const ORDER = ['chicken', 'squirrel', 'peasant', 'grandma', 'squire', 'fishmonger', 'hoplite', 'berserker', 'knight', 'ninja', 'scarecrow',
  'archer', 'musketeer', 'monkey', 'jester', 'thrower', 'pirate', 'bomber', 'cupid', 'bard', 'healer', 'disco', 'wizard', 'witch', 'storm',
  'robot', 'sumo', 'treant', 'lebron', 'giant', 'fish', 'databrick', 'hogrider', 'miner', 'djkhaled', 'megaknight', 'dragon', 'ultraman',
  'kendrick', 'drake', 'paak', 'nicki', 'augustine', 'luther', 'bonhoeffer', 'mlk', 'pastorhans', 'tung',
  'elon', 'zuck', 'jensen', 'spy', 'altman', 'swe', 'oncall', 'armadillo', 'bigbird', 'nathan', 'holmes',
  'minion', 'gru', 'squirrelking', 'joseph', 'jotaro', 'dio', 'naruto', 'titan', 'scout', 'eren', 'gpu', 'duck'];
const HIT_T = { thrust: 0.55, chop: 0.55, dual: 0.55, punch: 0.55, shove: 0.55, pounce: 0.45, bow: 0.8, gun: 0.5, throw: 0.62, hoops: 0.55, lob: 0.55, cast: 0.62, heal: 0.45, aura: 0.5, laser: 0.3, bomb: 0.3, summon: 0.5, breath: 0.3, specium: 0.55, rap: 0.5, tongue: 0.45, barrage: 0.85, rasengan: 0.6, grab: 0.4, none: 2 };
// What each ranged style throws or fires unless the unit names its own projectile.
const DEFAULT_PROJ = { bow: 'arrow', gun: 'bullet', throw: 'boulder', hoops: 'ball', cast: 'fire', rap: 'wave' };
const SPREAD = { arrow: 0.05, heart: 0.05, bullet: 0.015, cannon: 0.03, boulder: 0.07, ball: 0.05, fire: 0.04, hex: 0.04, pie: 0.05, peel: 0.06, wave: 0.02, cash: 0.08, rocket: 0.04, token: 0.02, freeze: 0.01, clacker: 0.14 };

let NEXT_ID = 1;

// A fresh standing body on whatever is underfoot at (x, z) (a roof, or the ground), or in the air for fliers.
function standBody(x, z, S, fx, t) {
  const b = buildBody(x, z, S, fx), g = groundH(x, z) + (t && t.fly ? t.fly : 0);
  if (g) for (const p of b.pts) { p.y += g; p.py += g; }
  b.climb = (t && t.climb ? t.climb : 30) * S;
  return b;
}

class Unit {
  constructor(key, team, x, z) {
    this.key = key; this.t = TYPES[key]; this.team = team;
    this.id = NEXT_ID++;
    this.S = this.t.S;
    this.fx = team === 0 ? 1 : -1; this.fz = 0;
    this.body = standBody(x, z, this.S, this.fx, this.t);
    this.hp = this.t.hp; this.alive = true;
    this.mass = this.S * this.S * (this.t.heavy || 1);
    this.r = 9 * this.S * Math.sqrt(this.t.fat || 1);
    this.phase = R() * TAU;
    this.cdT = R() * 0.6;
    this.act = 'idle'; this.actT = 0; this.fired = false; this.alt = false;
    this.aimY = 0.2;
    this.target = null; this.retarget = R() * 0.4;
    this.stun = 0; this.recover = 1;
    this.hitFlash = 0; this.kills = 0;
    this.home = team;               // the side it was placed on; `team` changes while charmed
    this.charm = 0; this.charmCool = 0; this.inspired = 0; this.dance = 0;
    this.burrow = false; this.emerged = false; this.leaping = false; this.leapT = 0; this.leapCd = 0;
    this.breath = 0; this.footUp = [false, false]; this.clones = 0; this.owner = null;
    this.anchored = false; this.ax = 0; this.az = 0;   // where a standing unit holds its ground
    this.daze = 0; this.peace = 0; this.ward = 0;       // picking up cash; laid down arms; shielded by a friend
    this.overclock = 0; this.hidden = false; this.revealed = false; this.rehired = false; this.rehireT = 0;
    this.paged = 0; this.pageCd = 4 + R() * 3; this.cast = false;
    this.frozen = 0; this.iced = 0; this.flee = 0; this.fled = false; this.barrageT = 0; this.zaCd = 4; this.rollerCd = 9; this.vanished = false;
    this.held = null; this.grabbed = null; this.shots = 0; this.heat = 0; this.shifted = false; this.shiftT = this.t.shiftDelay || 5;
    this.skT = null; this.skFor = null; this.casting = 0; this.castT = 0; this.castSk = null; this.castPose = null;
    this.hard = 0; this.armorHP = this.t.armorHP || 0; this.armorOff = false; this.buff = 0; this.lives = this.t.lives || 0;
    this.stuckT = 0; this.lastX = x; this.lastZ = z; this.detour = 0; this.detourSide = 1; this.slow = 0;
  }
  get P() { return this.body.pts[J.PELVIS]; }
}

function nearestEnemy(u, units) {
  const p = u.P;
  let best = null, bd = Infinity;
  for (const e of units) {
    if (!e.alive || e.team === u.team || e.burrow || e.hidden) continue;
    if (e.t.fly && !u.t.range && !u.t.fly && !u.t.odm && e.P.y - groundH(e.P.x, e.P.z) > 60) continue;
    // Someone up on a roof too high to climb is a last resort for anyone who can't shoot, swing or fly up there.
    const high = !u.t.range && !u.t.odm && !u.t.fly && e.P.y - u.P.y > (u.body.climb || 30) + 20 * u.S;
    // Scarecrows are irresistible: they count as much closer than they are.
    const dx = e.P.x - p.x, dz = e.P.z - p.z, d = (dx * dx + dz * dz) * (e.t.taunt ? 0.2 : 1) * (high ? 30 : 1);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

// Healers pick the ally who most needs it, weighing distance against missing health.
function healTarget(u, units) {
  const p = u.P;
  let best = null, bs = Infinity;
  for (const a of units) {
    if (!a.alive || a.team !== u.team || a === u || a.hp >= a.t.hp) continue;
    const dx = a.P.x - p.x, dz = a.P.z - p.z;
    const score = Math.sqrt(dx * dx + dz * dz) + (a.hp / a.t.hp) * 200;
    if (score < bs) { bs = score; best = a; }
  }
  return best;
}

function nearestAlly(u, units) {
  const p = u.P;
  let best = null, bd = Infinity;
  for (const a of units) {
    if (!a.alive || a.team !== u.team || a === u) continue;
    const dx = a.P.x - p.x, dz = a.P.z - p.z, d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}

// Is there a wall or house between points a and b?
function lineBlocked(a, b) {
  for (let i = 1; i < 8; i++) {
    const k = i / 8;
    if (insideBlock(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k)) return true;
  }
  return false;
}

function turnToward(u, dx, dz, k) {
  let fx = u.fx + (dx - u.fx) * k, fz = u.fz + (dz - u.fz) * k;
  const L = Math.sqrt(fx * fx + fz * fz) || 1;
  u.fx = fx / L; u.fz = fz / L;
}

function updateUnit(u, W, active) {
  if (u.hitFlash > 0) u.hitFlash -= DT;
  if (u.iced > 0) u.iced -= DT;
  if (u.hard > 0) u.hard -= DT;
  if (u.buff > 0) u.buff -= DT;
  if (u.slow > 0) u.slow -= DT;
  if (u.frozen > 0) { u.frozen -= DT; return; }   // stopped time or a freeze ray: nothing moves, nothing acts
  if (!u.alive) {
    if (u.rehireT > 0) { u.rehireT -= DT; if (u.rehireT <= 0) rehire(u, W); }
    return;
  }
  if (u.t.regen && u.hp < u.t.hp) u.hp = Math.min(u.t.hp, u.hp + u.t.regen * DT);
  if (u.casting > 0) { u.casting -= DT; u.castT += DT; }
  if (u.stun > 0) {
    u.stun -= DT; u.act = 'idle'; u.casting = 0;
    if (u.stun <= 0) u.recover = 0;
  } else if (u.recover < 1) u.recover = Math.min(1, u.recover + DT / 0.7);
  const m = u.stun > 0 ? 0.04 : 0.15 + 0.85 * u.recover;
  if (u.charm > 0) {
    u.charm -= DT;
    if (u.charm <= 0 && u.team !== u.home) { u.team = u.home; u.target = null; u.retarget = 0; u.charmCool = 5; }
  } else if (u.charmCool > 0) u.charmCool -= DT;
  if (u.dance > 0) { u.dance -= DT; u.act = 'idle'; }
  if (u.daze > 0) { u.daze -= DT; u.act = 'idle'; }
  if (u.peace > 0) u.peace -= DT;
  if (u.ward > 0) u.ward -= DT;
  if (u.overclock > 0) u.overclock -= DT;
  if (u.paged > 0) { u.paged -= DT; u.act = 'idle'; }
  if (u.heat > 0) u.heat -= DT;
  if (u.flee > 0) { u.flee -= DT; u.hp = Math.min(u.t.hp, u.hp + 25 * DT); }   // running away, breathing (Hamon)
  if (active) {
    // Spies wear the enemy's colours until they strike; Nathan Fielder brings his actors.
    if (u.t.stealth && !u.revealed) u.hidden = true;
    if (u.t.actors && !u.cast) {
      u.cast = true;
      for (let i = 0; i < u.t.actors; i++) spawnUnit(W, 'actor', u.P.x - u.fx * 10, u.P.z + (i ? 30 : -30), u);
    }
    // Gru brings his Minions; Naruto brings his shadow clones.
    if ((u.t.minions || u.t.clones) && !u.cast) {
      u.cast = true;
      const n = u.t.minions || u.t.clones, key = u.t.minions ? 'minion' : 'narutoclone';
      for (let i = 0; i < n; i++) spawnUnit(W, key, u.P.x + u.fx * 20, u.P.z + (i - (n - 1) / 2) * 26, u);
      if (u.t.clones) {
        puff(W, u.P.x, 20, u.P.z, 16, '#f4f4f4', 80, 8);
        if (W.callouts) W.callouts.push({ x: u.P.x, y: u.body.pts[J.HEAD].y + 34, z: u.P.z, life: 1.4, max: 1.4, text: 'jutsu' });
        SFX.play('poof');
      }
    }
    // Eren: once he is hurt, or the enemy is close and he has had a few seconds, he becomes the Attack Titan.
    if (u.t.shift && !u.shifted && u.stun <= 0) {
      const T0 = u.target, near = T0 && T0.alive && (T0.P.x - u.P.x) ** 2 + (T0.P.z - u.P.z) ** 2 < (u.t.shiftNear || 260) ** 2;
      if (near || u.t.shiftNow) u.shiftT -= DT;
      if (u.hp < u.t.hp * (u.t.shiftHp || 0.6) || u.shiftT <= 0) { titanShift(u, W); return; }
    }
    if (u.t.timeStop && (u.zaCd -= DT) <= 0 && u.target && u.target.alive) zaWarudo(u, W);
    if (u.t.roller && (u.rollerCd -= DT) <= 0 && u.target && u.target.alive) roadRoller(u, W);
    if (u.t.flee && !u.fled && u.hp < u.t.hp * 0.3) {
      u.fled = true; u.flee = 3; u.act = 'idle';
      if (W.callouts) W.callouts.push({ x: u.P.x, y: u.body.pts[J.HEAD].y + 30, z: u.P.z, life: 1.4, max: 1.4, text: 'nigerundayo' });
      SFX.play('whoosh');
    }
    if (u.t.pager && (u.pageCd -= DT) <= 0) {
      u.paged = 1.2; u.pageCd = 9 + R() * 3; u.act = 'idle';
      if (W.callouts) W.callouts.push({ x: u.P.x, y: u.body.pts[J.HEAD].y + 30, z: u.P.z, life: 1.2, max: 1.2, text: 'paged' });
      SFX.play('pager');
    }
  }
  const calm = u.peace > 0;
  if (u.inspired > 0) u.inspired -= DT;
  u.cdT -= DT * (u.inspired > 0 ? 1.7 : 1) * (u.overclock > 0 && u.t.overclockable ? 1.6 : 1);
  if (u.leapCd > 0) u.leapCd -= DT;

  let moving = false;
  const cheer = active && W.over;
  if (active) {
    u.retarget -= DT;
    if (!u.target || !u.target.alive || u.retarget <= 0) {
      u.target = u.t.heal ? healTarget(u, W.units) || nearestAlly(u, W.units) : u.t.support ? nearestAlly(u, W.units)
        : u.t.stealth ? mostValuable(u, W.units) : u.t.hunter ? biggestTitan(u, W.units) || nearestEnemy(u, W.units) : nearestEnemy(u, W.units);
      u.retarget = 0.35 + R() * 0.2;
    }
  } else u.target = null;

  if (active && u.t.burrow && !u.emerged && !cheer && u.stun <= 0 && burrowStep(u, W)) return;
  if (u.breath > 0) { u.breath -= DT; if (u.stun <= 0) breathe(u, W); }
  if (u.leaping) checkLanding(u, W);
  if (u.t.stomp && active) stomp(u, W);
  if (active && u.t.onStart && u.startedFor !== u.t) { u.startedFor = u.t; STARTS[u.t.onStart](u, W); }
  if (u.t.tick && TICKS[u.t.tick]) TICKS[u.t.tick](u, W, active, u.target);
  if (!u.alive) return;

  const T = u.target, pel = u.P;
  if (T && u.stun <= 0 && !cheer && !(u.dance > 0) && !(u.daze > 0) && !(u.paged > 0)) {
    const tp = T.P, dx = tp.x - pel.x, dz = tp.z - pel.z;
    const d = Math.sqrt(dx * dx + dz * dz) || 1;
    turnToward(u, dx / d, dz / d, 0.12);
    const busy = active && !calm && (u.t.skills ? runSkills(u, W, T, d) : false);
    if (busy) {
      // Casting: stand and face the target until the ability is done.
      if (u.castSk && u.castSk.walk) moving = d > (u.t.reach || 40) + T.r;
    } else if (u.flee > 0) {
      // Nigerundayo: turn tail and run.
      turnToward(u, -dx / d, -dz / d, 0.4);
      moving = true;
    } else if (u.t.heal || u.t.support) {
      // Stay close to the army; walk up to whoever is hurt (healers) or just play (bards).
      const needs = u.t.heal ? T.hp < T.t.hp : true;
      if (u.act !== 'attack') {
        if (d > (needs && u.t.heal ? u.t.range * 0.9 : 90)) moving = true;
        else if (needs && u.cdT <= 0 && u.recover > 0.6) startAttack(u);
      }
    } else {
      const ranged = !!u.t.range;
      const reach = ranged ? u.t.range : u.t.reach + T.r;
      if (u.t.march) {
        // Wall Titans never stop walking.
        moving = true;
        if (u.act !== 'attack' && u.cdT <= 0 && d < reach && u.recover > 0.6) startAttack(u);
      } else if (u.t.colossal) {
        // Keeps striding through the enemy while the Specium Ray recharges.
        moving = d > 150 + T.r;
        if (u.act !== 'attack' && u.cdT <= 0 && d < reach && u.recover > 0.6 && !calm) startAttack(u);
      } else if (u.act !== 'attack') {
        if (u.t.leap && !u.leaping && u.leapCd <= 0 && d > 90 && d < (u.t.leapMax || 300) && !T.leaping && u.recover > 0.6 && !calm) leap(u, T, d);
        else if (d > reach * (ranged ? 1 : 0.85) || (!ranged && Math.abs(T.P.y - pel.y) > (40 + u.t.reach) * Math.max(u.S, T.S) && !T.t.fly)) moving = true;
        else if (ranged && TERRAIN.list.length && u.t.speed > 0 && ((u.losT = (u.losT || 0) - DT) > 0 ? u.losBlocked : (u.losT = 0.5, u.losBlocked = lineBlocked(u.body.pts[J.CHEST], T.body.pts[J.CHEST])))) moving = true;
        else if (u.cdT <= 0 && u.recover > 0.6 && !calm) startAttack(u);
      }
    }
    const st = u.t.style;
    if (u.act === 'attack' && (st === 'bow' || st === 'gun' || st === 'laser')) {
      const ch = u.body.pts[J.CHEST], tc = T.body.pts[J.CHEST];
      const P0 = st === 'laser' ? null : PROJ[u.t.proj || DEFAULT_PROJ[st]];
      const v = P0 ? aim(ch, tc, P0.speed, GRAV * P0.g, false) : { x: tc.x - ch.x, y: tc.y - ch.y, z: tc.z - ch.z };
      const h = Math.sqrt(v.x * v.x + v.z * v.z) || 1;
      u.aimY = clamp(v.y / h, -0.3, 1.4);
    }
  } else if (!active) {
    turnToward(u, u.team === 0 ? 1 : -1, 0, 0.05);
  }

  if (u.act === 'attack') {
    u.actT += DT / u.t.anim;
    if (u.t.style === 'barrage' && u.actT > 0.15 && u.actT < 0.8 && (u.barrageT -= DT) <= 0) { u.barrageT = 0.07; barrageHit(u, W, false); }
    if (!u.fired && u.actT >= HIT_T[u.t.style]) { u.fired = true; strike(u, W); }
    if (u.actT >= 1) u.act = 'idle';
  }
  if (u.held) holdVictim(u, W);
  if (moving && TERRAIN.list.length && u.t.speed > 0) {
    if ((u.stuckT += DT) > 0.6) {
      const mv = (pel.x - u.lastX) ** 2 + (pel.z - u.lastZ) ** 2;
      if (mv < (8 * u.S) ** 2 && u.detour <= 0) { u.detour = 0.9; u.detourSide = R() < 0.5 ? -1 : 1; }
      u.stuckT = 0; u.lastX = pel.x; u.lastZ = pel.z;
    }
  }
  if (u.detour > 0) {
    u.detour -= DT;
    if (moving && T) {
      // Head off at an angle to the target to get round whatever is in the way.
      const tx = T.P.x - pel.x, tz = T.P.z - pel.z, L = Math.sqrt(tx * tx + tz * tz) || 1, c = 0.26, s2 = 0.966 * u.detourSide;
      turnToward(u, (tx * c - tz * s2) / L, (tz * c + tx * s2) / L, 0.35);
    }
  }
  musclePose(u, moving, m, cheer && W.over, W);
}

function startAttack(u) {
  u.act = 'attack'; u.actT = 0; u.fired = false; u.alt = !u.alt;
  if (u.t.stealth) { u.hidden = false; u.revealed = true; }
  if (u.t.style === 'pounce') {
    // A short leap at the target.
    for (const j of [J.PELVIS, J.CHEST, J.HEAD]) addVel(u.body.pts[j], u.fx * 150, 170, u.fz * 150);
  }
  u.cdT = u.t.cd * (0.85 + R() * 0.3);
}

// ---------- poses ----------
// Arm keyframes, relative to the chest in the unit's own frame, in units of S:
// [forward, up, right, dirForward, dirUp, dirRight]. Negative "right" is the left arm.
const GUARD_R = [8, -6, 6, 0.6, 0.8, 0];
const LEVEL_R = [6, -4, 6, 1, 0.25, 0];
const HANG_R = [1, -18, 6, 0.1, -1, 0];
const HANG_L = [1, -18, -6, 0.1, -1, 0];
const SHIELD_L = [10, -4, -5, 1, 0, 0];
const mirror = a => [a[0], a[1], -a[2], a[3], a[4], -a[5]];
const GUARD_L = mirror(GUARD_R);

const THRUST = [[0, LEVEL_R], [0.45, [-5, -1, 6, 1, 0.08, 0]], [0.58, [21, -1, 4, 1, -0.05, 0]], [1, LEVEL_R]];
const CHOP = [[0, GUARD_R], [0.42, [-3, 13, 6, -0.5, 1, 0]], [0.58, [17, -5, 5, 1, -0.7, 0]], [1, GUARD_R]];
const CHOP_L = CHOP.map(([t, a]) => [t, mirror(a)]);
const PUNCH_REST = [6, -6, 7, 1, 0, 0];
const PUNCH = [[0, PUNCH_REST], [0.45, [-4, 2, 8, 1, 0.1, 0]], [0.6, [24, 0, 5, 1, 0, 0]], [1, PUNCH_REST]];
const PUNCH_L = PUNCH.map(([t, a]) => [t, mirror(a)]);
const THROW_R = [[0, [4, -10, 5, 0, -1, 0]], [0.45, [-4, 17, 3, -0.3, 1, 0]], [0.55, [-5, 18, 3, -0.3, 1, 0]], [0.66, [16, 6, 3, 1, 0.2, 0]], [1, [4, -10, 5, 0, -1, 0]]];
const THROW_L = THROW_R.map(([t, a]) => [t, mirror(a)]);
const STAFF_R = [8, -5, 6, 0.15, 1, 0];
const CAST_R = [[0, STAFF_R], [0.5, [12, 8, 5, 0.6, 1, 0]], [0.62, [18, 4, 5, 1, 0.3, 0]], [1, STAFF_R]];
const CAST_L = [[0, HANG_L], [0.5, [10, 10, -5, 0.5, 1, 0]], [0.62, [16, 6, -5, 1, 0.3, 0]], [1, HANG_L]];

function keyf(frames, t) {
  for (let i = 1; i < frames.length; i++) {
    if (t <= frames[i][0]) {
      const [t0, a] = frames[i - 1], [t1, b] = frames[i];
      const k = smooth(clamp((t - t0) / (t1 - t0), 0, 1));
      return a.map((v, j) => v + (b[j] - v) * k);
    }
  }
  return frames[frames.length - 1][1];
}

// Arms up, arms down, swapping sides on the beat.
function dancePose(u, time) {
  return dsin(time * 5 + u.phase) > 0
    ? { r: [4, 16, 7, 0.3, 1, 0], l: [10, -10, -6, 0.6, -1, 0] }
    : { r: [10, -10, 6, 0.6, -1, 0], l: [4, 16, -7, 0.3, 1, 0] };
}

function armPose(u, moving, cheer, time) {
  const st = u.t.style, att = u.act === 'attack', t = u.actT;
  const sw = moving ? dsin(u.phase) * 3 : 0;
  const swing = (a, s) => [a[0] + s, a[1], a[2], a[3], a[4], a[5]];
  if (u.dance > 0 || u.t.aura === 'disco') return dancePose(u, time);
  if (u.casting > 0 && u.castPose && CAST_POSES[u.castPose]) return CAST_POSES[u.castPose](u, u.castSk && u.castSk.lock ? clamp(u.castT / u.castSk.lock, 0, 1) : 0.5, time);
  if (u.leaping) return { r: [4, 16, 7, 0.2, 1, 0], l: [4, 16, -7, 0.2, 1, 0] };
  if (u.paged > 0) return { r: [4, 12, 5, 0, 1, 0], l: [6, -8, -5, 0.6, -0.5, 0] };   // phone to the ear
  if (u.t.clones && moving && u.act !== 'attack') return { r: [-10, -6, 6, -1, -0.3, 0], l: [-10, -6, -6, -1, -0.3, 0] };   // the Naruto run
  if (u.daze > 0) return { r: [10, -16, 4, 0.3, -1, 0], l: [10, -16, -4, 0.3, -1, 0] };   // stooping for the cash
  if (cheer) {
    const b = dsin(time * 9 + u.phase) * 2;
    return { r: [4, 16 + b, 7, 0.2, 1, 0], l: [4, 16 - b, -7, 0.2, 1, 0] };
  }
  switch (st) {
    case 'thrust': {
      const r = att ? keyf(THRUST, t) : (u.t.weapon === 'spear' ? LEVEL_R : GUARD_R);
      return { r, l: u.t.shield ? SHIELD_L : null }; // null: two-handed grip on the shaft
    }
    case 'chop': return { r: att ? keyf(CHOP, t) : GUARD_R, l: SHIELD_L };
    case 'dual':
      return { r: att && !u.alt ? keyf(CHOP, t) : GUARD_R, l: att && u.alt ? keyf(CHOP_L, t) : GUARD_L };
    case 'punch':
      return { r: att && !u.alt ? keyf(PUNCH, t) : swing(PUNCH_REST, sw), l: att && u.alt ? keyf(PUNCH_L, t) : swing(mirror(PUNCH_REST), -sw) };
    case 'bow': {
      const e = u.aimY;
      if (!att) return { r: swing(HANG_R, sw), l: [6, -10, -5, 0.8, -0.3, 0] };
      const l = [17, 3, -1, 1, e, 0];
      const r = keyf([[0, [15, 3, 0, 1, e, 0]], [0.75, [1, 3, 1, 1, e, 0]], [0.8, [1, 3, 1, 1, e, 0]], [0.86, [-2, 4, 2, 1, e, 0]], [1, [8, -6, 5, 0.3, -1, 0]]], t);
      return { r, l };
    }
    case 'throw':
      return att ? { r: keyf(THROW_R, t), l: keyf(THROW_L, t) } : { r: [6, 2, 5, 0, 1, 0], l: [6, 2, -5, 0, 1, 0] };
    case 'cast':
      return att ? { r: keyf(CAST_R, t), l: keyf(CAST_L, t) } : { r: STAFF_R, l: swing(HANG_L, -sw) };
    case 'gun': {
      const e = u.aimY, rest = [6, -4, 5, 0.5, 0.8, 0], aimP = [4, 4, 3, 1, e, 0];
      const r = att ? keyf([[0, rest], [0.25, aimP], [0.5, aimP], [0.58, [-1, 6, 3, 1, e + 0.5, 0]], [0.72, aimP], [1, rest]], t) : rest;
      return { r, l: null };
    }
    case 'bomb':
      return { r: [6, 9, 4, 0, 1, 0], l: [6, 9, -4, 0, 1, 0] };
    case 'heal': {
      const up = [12, 10, 5, 0.5, 1, 0];
      return att ? { r: keyf([[0, STAFF_R], [0.4, up], [0.7, up], [1, STAFF_R]], t), l: keyf([[0, HANG_L], [0.4, [8, 8, -5, 0.4, 1, 0]], [0.7, [8, 8, -5, 0.4, 1, 0]], [1, HANG_L]], t) }
        : { r: STAFF_R, l: swing(HANG_L, -sw) };
    }
    case 'rap':
      return { r: [6, 9, 3, 0.2, 1, 0], l: att ? [16, 4, -5, 1, 0.2, 0] : swing(HANG_L, -sw) };
    case 'lob': {
      // Drake waits with a little dance.
      if (u.key === 'drake' && !att) return { r: [6, 4 + dsin(time * 6 + u.phase) * 4, 6, 0.4, 0.9, 0], l: [8, -2, -4, 0.6, 0.2, 0] };
      const rest = [8, -2, 6, 0.6, 0.6, 0];
      const r = att ? keyf([[0, rest], [0.4, [-6, 12, 6, -0.4, 1, 0]], [0.55, [16, 10, 5, 1, 0.5, 0]], [0.7, [18, 2, 5, 1, -0.4, 0]], [1, rest]], t) : rest;
      return { r, l: swing(HANG_L, -sw) };
    }
    case 'aura': {
      if (u.t.aura === 'anotherone') {
        // Mic to the mouth; the other hand goes up when the beat drops.
        return { r: [7, 9, 3, 0.2, 1, 0], l: att ? [6, 17, -6, 0.2, 1, 0] : swing(HANG_L, -sw) };
      }
      if (u.t.aura === 'drum') {
        const hit = dsin((att ? t * 30 : time * 8) + u.phase);
        return { r: [9, -7 + hit * 2, 3, 0.6, -0.7, 0], l: [9, -7 - hit * 2, -3, 0.6, -0.7, 0] };
      }
      if (u.t.aura === 'bass') return att ? { r: [16, 6, 5, 1, 0.3, 0], l: [16, 6, -5, 1, 0.3, 0] } : { r: [7, 9, 3, 0.2, 1, 0], l: swing(HANG_L, -sw) };
      if (u.t.aura === 'heal' || u.t.aura === 'revive') return att ? { r: [6, 14, 6, 0.2, 1, 0], l: [6, 14, -6, 0.2, 1, 0] } : { r: STAFF_R, l: [8, -4, -4, 0.8, 0.3, 0] };
      if (u.t.aura === 'dream') return { r: att ? [8, 15, 5, 0.3, 1, 0] : [6, 2, 5, 0.6, 0.6, 0], l: [8, -2, -4, 0.8, 0.3, 0] };
      if (u.t.aura === 'ward') return { r: [8, -6, 5, 0.6, -0.2, 0], l: [8, -6, -5, 0.6, -0.2, 0] };
      // Bard: left hand on the lute's neck, right hand strumming.
      const strum = att ? dsin(t * 40) * 2 : 0;
      return { r: [7, -6 + strum, 3, 0.1, -1, 0], l: [13, 2, -3, 1, 0.5, 0] };
    }
    case 'grab': {
      // Reach out low, lift the victim up high, then hurl it.
      const rest = [8, -8, 7, 1, -0.3, 0];
      const r = att ? keyf([[0, rest], [0.4, [22, -10, 5, 1, -0.4, 0]], [0.6, [10, 14, 6, 0.4, 1, 0]], [0.82, [6, 16, 6, 0.1, 1, 0]], [0.92, [24, 6, 5, 1, 0.3, 0]], [1, rest]], t) : swing(rest, sw);
      return { r, l: att ? [14, -6, -7, 1, -0.2, 0] : swing(mirror(rest), -sw) };
    }
    case 'barrage':
      return att ? { r: [8, 2, 4, 1, 0, 0], l: [8, 2, -4, 1, 0, 0] } : { r: [6, -4, 5, 0.3, -0.6, 0], l: [6, -4, -5, 0.3, -0.6, 0] };
    case 'rasengan': {
      const r = att ? keyf([[0, [10, 0, 6, 1, 0, 0]], [0.5, [4, 4, 7, 0.5, 0.5, 0]], [0.62, [22, 0, 4, 1, 0, 0]], [1, [10, 0, 6, 1, 0, 0]]], t) : swing(GUARD_R, sw);
      return { r, l: att ? [10, 2, -2, 1, 0.2, 0.3] : swing(HANG_L, -sw) };
    }
    case 'tongue':
      return { r: swing(HANG_R, sw), l: swing(HANG_L, -sw) };
    case 'summon': {
      // Typing on a laptop held out in front.
      if (u.t.weapon === 'laptop') { const k = att ? dsin(t * 50) : 0; return { r: [10, -6 + k, 4, 0.2, -1, 0], l: [10, -6 - k, -4, 0.2, -1, 0] }; }
      const flap = att ? dsin(t * 30) * 3 : dsin(time * 4 + u.phase);
      return { r: [3, -4 + flap, 9, 0, -1, 0.3], l: [3, -4 + flap, -9, 0, -1, -0.3] };
    }
    case 'specium':
      // The Specium pose: right forearm upright, left forearm across in front of it.
      return att ? { r: [12, 2, 1, 0, 1, 0], l: [10, -2, -5, 0, 0, 1] } : { r: swing(HANG_R, sw), l: swing(HANG_L, -sw) };
    case 'laser':
      return { r: att ? [16, 4, 3, 1, u.aimY, 0] : [10, -2, 5, 1, 0.1, 0], l: swing(HANG_L, -sw) };
    case 'pounce': {
      const rest = [6, -4, 5, 1, 0.2, 0];
      const frames = [[0, rest], [0.3, [2, 4, 6, 1, 0.5, 0]], [0.5, [16, 0, 4, 1, -0.2, 0]], [1, rest]];
      return att ? { r: keyf(frames, t), l: mirror(keyf(frames, t)) } : { r: rest, l: mirror(rest) };
    }
    case 'hoops': {
      const hold = [10, 0, 4, 1, 0, 0];
      const frames = [[0, hold], [0.35, [2, 16, 4, 0, 1, 0]], [0.55, [16, 12, 3, 1, 0.6, 0]], [0.7, [18, 4, 3, 1, -0.3, 0]], [1, hold]];
      return att ? { r: keyf(frames, t), l: mirror(keyf(frames, t)) } : { r: swing(hold, sw * 0.5), l: swing(mirror(hold), sw * 0.5) };
    }
    case 'shove': {
      const rest = [8, -2, 9, 1, 0, 0], frames = [[0, rest], [0.45, [0, 2, 10, 1, 0.1, 0]], [0.6, [24, 2, 8, 1, 0, 0]], [1, rest]];
      return att ? { r: keyf(frames, t), l: mirror(keyf(frames, t)) } : { r: swing(rest, sw), l: swing(mirror(rest), -sw) };
    }
  }
  return { r: HANG_R, l: HANG_L };
}

function musclePose(u, moving, m, cheer, W) {
  const pts = u.body.pts, S = u.S, pel = pts[J.PELVIS];
  const fx = u.fx, fz = u.fz, sx = -fz, sz = fx; // (sx, sz) points to the unit's right
  const vp = { x: pel.x - pel.px, y: pel.y - pel.py, z: pel.z - pel.pz };
  const hipH = (BONES.thigh + BONES.shin) * S * 0.92;
  const g0 = groundH(pel.x, pel.z) + (u.t.fly || 0);
  const footY = Math.min(pts[J.LFOOT].y, pts[J.RFOOT].y) - g0;
  const mount = u.t.mount;      // riders' feet dangle beside the hog instead of walking
  const grounded = u.t.fly ? m > 0.3 && u.alive
    : !u.leaping && pel.y > g0 - 5 * S && onGround(pel) && (mount ? pel.y - g0 < hipH * 1.4 : footY < 6 * S || pel.y - g0 < 20 * S);

  if (!grounded) u.anchored = false;
  if (grounded && m > 0.3) {
    // Standing units hold their own weight; stunned or airborne ones get the full force of gravity.
    const gc = GRAV * DT * DT * m;
    for (let i = 0; i < pts.length; i++) if (mount || (i !== J.LFOOT && i !== J.RFOOT)) pts[i].py -= gc;
    // Light units (under a person's mass) get a boost that grows as mass drops, up to 2.5 times.
    // Short legs lose more to ground drag, so it climbs steeply for the smallest ones.
    const light = u.mass < 1 ? Math.min(2.5, Math.pow(u.mass, -0.75)) : 1;
    const sp = moving ? u.t.speed * DT * light * (u.inspired > 0 ? 1.35 : 1) * (u.slow > 0 ? 0.5 : 1) * (u.buff > 0 && u.t.buffSpeed ? u.t.buffSpeed : 1) : 0;
    const k = 0.18 * m * ENV.traction;
    // Standing still, hold the spot where the unit stopped. The knees' forward pull reacts back on the
    // hips, and ground friction soaks up the forward half at the feet, so without this every idle unit
    // creeps backwards. Walking, a real knock (over a few units), or a stagger picks a new spot.
    const slip = Math.max(4 * S, 8);
    if (moving || u.recover < 1 || !u.anchored || (pel.x - u.ax) ** 2 + (pel.z - u.az) ** 2 > slip * slip) {
      u.ax = pel.x; u.az = pel.z; u.anchored = true;
    }
    const tvx = moving ? fx * sp : (u.ax - pel.x) * 0.2, tvz = moving ? fz * sp : (u.az - pel.z) * 0.2;
    vp.x += (tvx - vp.x) * k;
    vp.z += (tvz - vp.z) * k;
    const hop = cheer ? Math.max(0, dsin(W.time * 9 + u.phase)) * 6 * S : 0;
    vp.y += (0 - vp.y) * 0.25 * m + (g0 + hipH + hop - pel.y) * 0.12 * m;
    pel.px = pel.x - vp.x; pel.py = pel.y - vp.y; pel.pz = pel.z - vp.z;
  }
  if (m <= 0) return;
  u.phase += Math.sqrt(vp.x * vp.x + vp.z * vp.z) / (S * 6);

  const lean = ((moving ? 4 : 1.5) + (u.act === 'attack' ? 2 : 0)) * S;
  const cx = pel.x + fx * lean, cy = pel.y + BONES.torso * S, cz = pel.z + fz * lean;
  drive(pts[J.CHEST], cx, cy, cz, 0.25 * m, 0.3 * m, vp, pel);
  drive(pts[J.HEAD], cx + fx * 1.5 * S, cy + BONES.neck * S, cz + fz * 1.5 * S, 0.2 * m, 0.25 * m, vp, pts[J.CHEST]);

  const stride = moving ? 7 * S : 0, lift = moving ? 5 * S : 0;
  const drop = Math.max(0, pel.y - g0 - hipH);
  if (mount) for (const side of [-1, 1]) {
    const tx = pel.x + sx * side * 9 * S + fx * 2 * S, tz = pel.z + sz * side * 9 * S + fz * 2 * S;
    drive(pts[side < 0 ? J.LFOOT : J.RFOOT], tx, pel.y - 15 * S, tz, 0.25 * m, 0.3 * m, vp, pel);
    drive(pts[side < 0 ? J.LKNEE : J.RKNEE], pel.x + sx * side * 8 * S + fx * 5 * S, pel.y - 6 * S, pel.z + sz * side * 8 * S + fz * 5 * S, 0.15 * m, 0.25 * m, vp, pel);
  }
  else for (const side of [-1, 1]) {
    const ph = u.phase + (side < 0 ? 0 : PI);
    const fo = dsin(ph) * stride, ly = Math.max(0, dcos(ph)) * lift + drop + g0;
    const tx = pel.x + fx * fo + sx * side * 4 * S, tz = pel.z + fz * fo + sz * side * 4 * S;
    drive(pts[side < 0 ? J.LFOOT : J.RFOOT], tx, ly, tz, 0.3 * m, 0.3 * m, vp, pel);
    drive(pts[side < 0 ? J.LKNEE : J.RKNEE], (pel.x + tx) / 2 + fx * 5 * S, (pel.y + ly) / 2, (pel.z + tz) / 2 + fz * 5 * S, 0.12 * m, 0.2 * m, vp, pel);
  }

  const A = armPose(u, moving, cheer, W.time);
  const toWorld = (a, b, c) => [fx * a + sx * c, b, fz * a + sz * c];
  const setArm = (pose, hand, elbow) => {
    const h = toWorld(pose[0] * S, pose[1] * S, pose[2] * S);
    const d = toWorld(pose[3], pose[4], pose[5]);
    const dl = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1;
    const hx = cx + h[0], hy = cy + h[1], hz = cz + h[2];
    const e = BONES.fore * S / dl;
    drive(pts[hand], hx, hy, hz, 0.3 * m, 0.3 * m, vp, pts[J.CHEST]);
    drive(pts[elbow], hx - d[0] * e, hy - d[1] * e, hz - d[2] * e, 0.15 * m, 0.25 * m, vp, pts[J.CHEST]);
    return [hx, hy, hz, d[0] / dl, d[1] / dl, d[2] / dl];
  };
  const r = setArm(A.r, J.RHAND, J.RELB);
  if (A.l) setArm(A.l, J.LHAND, J.LELB);
  else {
    // Two-handed grip: the left hand holds the shaft a little further up.
    const g = 10 * S;
    drive(pts[J.LHAND], r[0] + r[3] * g, r[1] + r[4] * g, r[2] + r[5] * g, 0.25 * m, 0.3 * m, vp, pts[J.CHEST]);
    drive(pts[J.LELB], (cx + r[0]) / 2 - sx * 6 * S, (cy + r[1]) / 2 - 3 * S, (cz + r[2]) / 2 - sz * 6 * S, 0.12 * m, 0.25 * m, vp, pts[J.CHEST]);
  }
}

// ---------- combat ----------
function aim(from, to, speed, g, high) {
  const dx = to.x - from.x, dz = to.z - from.z, dy = to.y - from.y;
  if (g <= 0) {
    const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    return { x: dx / L * speed, y: dy / L * speed, z: dz / L * speed, t: L / speed };
  }
  const d = Math.sqrt(dx * dx + dz * dz) || 1;
  const v2 = speed * speed, disc = v2 * v2 - g * (g * d * d + 2 * dy * v2);
  const tan = disc < 0 ? 1 : (v2 + (high ? 1 : -1) * Math.sqrt(disc)) / (g * d);
  const cos = 1 / Math.sqrt(1 + tan * tan), h = cos * speed;
  return { x: dx / d * h, y: tan * cos * speed, z: dz / d * h, t: d / h };
}

function lead(u, T, speed, g, high) {
  const from = u.body.pts[J.CHEST], tc = T.body.pts[J.CHEST], tp = T.P;
  const first = aim(from, tc, speed, g, high);
  const t = Math.min(first.t, 2);
  const to = { x: tc.x + (tp.x - tp.px) / DT * t * 0.7, y: tc.y, z: tc.z + (tp.z - tp.pz) / DT * t * 0.7 };
  return aim(from, to, speed, g, high);
}

function strike(u, W) {
  const st = u.t.style, pts = u.body.pts;
  if (st === 'summon') { summonUnits(u, W); return; }
  if (st === 'tongue') { tongueGrab(u, W); return; }
  if (st === 'barrage') { barrageHit(u, W, true); return; }
  if (st === 'grab') { titanGrab(u, W); return; }
  if (st === 'rasengan') {
    // The Rasengan: one enormous hit on whoever is in front.
    const T = u.target, pel = u.P;
    if (T && T.alive && !T.burrow) {
      const dx = T.P.x - pel.x, dz = T.P.z - pel.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d < u.t.reach * 1.3 + T.r) {
        const k = u.t.knock, c = T.body.pts[J.CHEST];
        hurt(T, u.t.dmg, dx / d * k, k * 0.5, dz / d * k, null, W, u);
        glowBits(W, c.x, c.y, c.z, 16, ['#7fd6ff', '#ffffff'], 120, 3);
        if (W.callouts) W.callouts.push({ x: pel.x, y: u.body.pts[J.HEAD].y + 30, z: pel.z, life: 1.2, max: 1.2, text: 'rasengan' });
        SFX.play('rasengan');
      }
    }
    return;
  }
  if (st === 'specium') { speciumRay(u, W); return; }
  if (st === 'breath') { u.breath = 1.2; SFX.play('roar'); return; }
  if (st === 'heal') {
    const T = u.target;
    if (!T || !T.alive || T.team !== u.team) return;
    T.hp = Math.min(T.t.hp, T.hp + u.t.heal);
    W.beams.push({ a: u, b: T, life: 0.4 });
    const c = T.body.pts[J.CHEST];
    puff(W, c.x, c.y, c.z, 6, '#9be8a0', 50, 3 * T.S);
    SFX.play('chime');
    return;
  }
  if (st === 'bomb') {
    const c = pts[J.CHEST];
    explode(W, c.x, c.y, c.z, u.t.dmg, u.t.knock, 100, u);
    return;
  }
  if (st === 'aura') { auraPulse(u, W); return; }
  if (st === 'laser') {
    const T = u.target;
    if (!T || !T.alive) return;
    const pel = u.P, c = T.body.pts[J.CHEST], dx = c.x - pel.x, dz = c.z - pel.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (d > u.t.range * 1.1) return;
    const k = u.t.knock;
    hurt(T, u.t.dmg * (0.9 + R() * 0.2), dx / d * k, k * 0.3, dz / d * k, pel, W, u);
    W.beams.push({ a: u, b: T, life: 0.15, laser: true, gpu: !!u.t.chain });
    sparks(W, c.x, c.y, c.z, 5);
    SFX.play('pew');
    if (u.t.chain) rayTrace(u, T, W);
    if (u.t.overheat && ++u.shots >= u.t.overheat) {
      // Thermal throttling.
      u.shots = 0; u.cdT = 3; u.heat = 3;
      if (W.callouts) W.callouts.push({ x: pel.x, y: u.body.pts[J.HEAD].y + 30, z: pel.z, life: 1.2, max: 1.2, text: 'overheat' });
      SFX.play('sizzle');
    }
    return;
  }
  if (DEFAULT_PROJ[st] || st === 'lob') {
    const T = u.target && u.target.alive ? u.target : nearestEnemy(u, W.units);
    if (!T) return;
    const pel = u.P, tx = T.P.x - pel.x, tz = T.P.z - pel.z;
    if (st === 'hoops' && tx * tx + tz * tz < (50 * u.S + T.r) ** 2) {
      // Slam dunk: everyone close in front goes up in the air.
      for (const e of W.units) {
        if (!e.alive || e.team === u.team || e.burrow) continue;
        const dx = e.P.x - pel.x, dz = e.P.z - pel.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
        if (d > 50 * u.S + e.r) continue;
        const k = u.t.knock * 1.2;
        hurt(e, u.t.dmg * 1.3, dx / d * k * 0.6, k, dz / d * k * 0.6, pel, W, u);
      }
      W.shake = Math.max(W.shake, 6);
      puff(W, pel.x + u.fx * 20, 0, pel.z + u.fz * 20, 8, '#cdbb98', 90, 7);
      SFX.play('thud');
      return;
    }
    if (st === 'cast' && u.t.chain) { chainLightning(u, T, W); return; }
    const kind = u.t.proj || DEFAULT_PROJ[st], P0 = PROJ[kind];
    const a = pts[J.LHAND], b = pts[J.RHAND], S = u.S;
    const from = st === 'bow' || st === 'gun' ? a
      : st === 'throw' || st === 'hoops' ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + (st === 'throw' ? 6 : 4) * S, z: (a.z + b.z) / 2 }
      : st === 'cast' ? { x: b.x, y: b.y + 14 * S, z: b.z } : b;
    if (u.t.rud && R() < u.t.rud) {
      // Rapid unscheduled disassembly: the rocket blows up on the pad.
      explode(W, from.x, from.y, from.z, u.t.dmg, u.t.knock, 70, u);
      if (W.callouts) W.callouts.push({ x: from.x, y: from.y + 40, z: from.z, life: 1.4, max: 1.4, text: 'rud' });
      return;
    }
    // Banana peels are aimed at the ground just ahead of the target, everything else at the target.
    const v = kind === 'peel'
      ? aim(from, { x: T.P.x + T.fx * 35, y: 0, z: T.P.z + T.fz * 35 }, P0.speed, GRAV * P0.g, false)
      : lead(u, T, P0.speed, GRAV * P0.g, false);
    for (let i = 0; i < (u.t.volley || 1); i++) spawnProj(W, kind, from, jitter(v, SPREAD[kind]), u);
    if (st === 'gun') {
      if (kind === 'freeze') SFX.play('freeze');
      else {
        puff(W, a.x, a.y, a.z, kind === 'cannon' ? 12 : 7, '#e9e4dc', 70, kind === 'cannon' ? 7 : 5);
        SFX.play(kind === 'cannon' ? 'boom' : 'bang');
      }
    } else SFX.play(st === 'bow' ? 'twang' : kind === 'token' ? 'pew' : kind === 'clacker' ? 'clack' : st === 'rap' ? 'rap' : kind === 'cash' ? 'cash' : kind === 'rocket' ? 'launch' : 'whoosh');
    return;
  }
  const pel = u.P, victims = [];
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow) continue;
    const dx = e.P.x - pel.x, dz = e.P.z - pel.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d > u.t.reach * 1.15 + e.r) continue;
    if ((dx * u.fx + dz * u.fz) / (d || 1) < 0.25) continue;
    if (Math.abs(e.P.y - pel.y) > (u.t.reach + 30) * Math.max(u.S, e.S)) continue;
    victims.push({ d, e });
  }
  if (!victims.length) return;
  let hit = victims;
  if (!u.t.aoe) {
    const t = victims.find(v => v.e === u.target);
    hit = [t || victims.reduce((a, b) => (b.d < a.d ? b : a))];
  }
  const up = st === 'punch' ? 0.75 : st === 'shove' ? 0.5 : st === 'thrust' || st === 'pounce' ? 0.25 : 0.4;
  const boost = u.buff > 0 && u.t.buffDmg ? u.t.buffDmg : 1;
  for (const { e } of hit) {
    const k = u.t.knock * (0.8 + R() * 0.4) * boost;
    hurt(e, u.t.dmg * (0.8 + R() * 0.4) * boost, u.fx * k, up * k, u.fz * k, pel, W, u, u.t.pierce || (u.buff > 0 && u.t.buffPierce) ? PIERCE : 0);
  }
  if (st === 'punch' || st === 'shove') { W.shake = Math.max(W.shake, 5); SFX.play('thud'); } else SFX.play(u.key === 'tung' ? 'tung' : 'hit');
}

// Strikes the target, then jumps to the nearest enemy not yet struck, up to t.chain times.
function chainLightning(u, T, W) {
  const s = u.body.pts[J.RHAND];
  let from = { x: s.x, y: s.y + 22 * u.S, z: s.z }, cur = T;
  const struck = [];
  for (let i = 0; i < u.t.chain && cur; i++) {
    struck.push(cur.id);
    const c = cur.body.pts[J.CHEST];
    W.bolts.push(boltPath(from, c));
    const dx = c.x - from.x, dz = c.z - from.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    const k = u.t.knock * (1 - i * 0.15);
    hurt(cur, u.t.dmg * (1 - i * 0.2), dx / d * k, k * 0.5, dz / d * k, null, W, u);
    sparks(W, c.x, c.y, c.z, 8);
    from = { x: c.x, y: c.y, z: c.z };
    let next = null, bd = 140 * 140;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || struck.includes(e.id)) continue;
      const ex = e.P.x - c.x, ez = e.P.z - c.z, d2 = ex * ex + ez * ez;
      if (d2 < bd) { bd = d2; next = e; }
    }
    cur = next;
  }
  W.flashes.push({ x: from.x, y: from.y, z: from.z, life: 0.2, max: 0.2, r: 30, bolt: true });
  SFX.play('zap');
}

// Cupid's arrows: the unit fights for `team` until the charm wears off.
function charm(e, team, dur, W) {
  if (e.charmCool > 0 && e.team === e.home) return;   // just came to its senses: immune for a few seconds
  if (e.team !== team) { e.team = team; e.target = null; e.retarget = 0; e.act = 'idle'; }
  e.charm = Math.max(e.charm, dur);
  const h = e.body.pts[J.HEAD];
  glowBits(W, h.x, h.y + 10, h.z, 6, ['#ff6fa8', '#ffc2da'], 30, 3);
  SFX.play('love');
}

// The Witch's hex: whatever it was, it is now a chicken on the same side.
function polymorph(e, W) {
  if (!e.alive) return;
  const p = e.P, c = e.body.pts[J.CHEST];
  glowBits(W, c.x, c.y, c.z, 14, ['#b56cff', '#e3c2ff', '#ffffff'], 70, 3.5);
  puff(W, c.x, c.y, c.z, 8, '#d8c2ff', 60, 6);
  const t = TYPES.chicken;
  e.key = 'chicken'; e.t = t; e.S = t.S;
  e.body = standBody(p.x, p.z, e.S, e.fx >= 0 ? 1 : -1, t);
  e.hp = t.hp; e.mass = e.S * e.S; e.r = 9 * e.S;
  e.act = 'idle'; e.stun = 0; e.recover = 0.3; e.target = null; e.retarget = 0; e.cdT = 0.5; e.inspired = 0; e.dance = 0;
  SFX.play('poof');
}

// A jagged line for the renderer. Visual only, so Math.random is fine.
function boltPath(a, b) {
  const pts = [[a.x, a.y, a.z]];
  for (let i = 1; i < 7; i++) {
    const t = i / 7, j = 10 * Math.sin(t * PI);
    pts.push([lerp(a.x, b.x, t) + rand(-j, j), lerp(a.y, b.y, t) + rand(-j, j), lerp(a.z, b.z, t) + rand(-j, j)]);
  }
  pts.push([b.x, b.y, b.z]);
  return { pts, life: 0.28 };
}

function jitter(v, a) {
  a = a || 0;
  return { x: v.x * (1 + RR(-a, a)), y: v.y * (1 + RR(-a, a)), z: v.z + RR(-a, a) * 60 };
}

// from: where the blow came from ({x, z}), or null for blasts and lightning, which shields and dodges can't stop.
// src: the unit to credit. Returns HIT, BLOCKED or DODGED.
const HIT = 0, BLOCKED = 1, DODGED = 2;
// flags: PIERCE gets through crystal hardening and armour (the Jaw's bite, thunder spears); BLAST is an explosion.
const PIERCE = 1, BLAST = 2;
function hurt(e, dmg, ix, iy, iz, from, W, src, flags) {
  let res = HIT;
  flags = flags || 0;
  if (e.hard > 0 && !(flags & PIERCE)) { dmg *= 0.1; ix *= 0.3; iy *= 0.3; iz *= 0.3; }
  if (e.t.armor && !e.armorOff) {
    if (flags & (PIERCE | BLAST)) {
      e.armorHP -= dmg;
      if (e.armorHP <= 0 && e.alive) breakArmor(e, W);
    } else { dmg *= 1 - e.t.armor; ix *= 0.6; iy *= 0.6; iz *= 0.6; }
  }
  if (e.t.onHurt && HURT_HOOKS[e.t.onHurt]) dmg = HURT_HOOKS[e.t.onHurt](e, dmg, from, W, src, flags);
  if (e.alive && from && e.stun <= 0) {
    if (e.t.dodge && R() < e.t.dodge) {
      // Sidestep: a quick hop to one side and no damage.
      const side = R() < 0.5 ? -1 : 1;
      for (const j of [J.PELVIS, J.CHEST]) addVel(e.body.pts[j], -e.fz * side * 160, 60, e.fx * side * 160);
      return DODGED;
    }
    if (e.t.block) {
      const dx = from.x - e.P.x, dz = from.z - e.P.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if ((dx * e.fx + dz * e.fz) / d > 0.3 && R() < e.t.block) {
        res = BLOCKED; dmg *= 0.15; ix *= 0.4; iy *= 0.4; iz *= 0.4;
        const h = e.body.pts[J.LHAND];
        sparks(W, h.x, h.y, h.z, 6);
        SFX.play('clank');
      }
    }
  }
  if (e.ward > 0) { dmg *= 0.65; ix *= 0.75; iy *= 0.75; iz *= 0.75; }
  if (src && src.overclock > 0) dmg *= 1.5;
  if (src && src.t.slayer && e.t.titan) dmg *= src.t.slayer;   // the back of the neck
  const inv = 1 / e.mass, pts = e.body.pts;
  for (let i = 0; i < pts.length; i++) {
    const w = i === J.CHEST || i === J.HEAD ? 1 : i === J.PELVIS ? 0.75 : 0.5;
    addVel(pts[i], ix * inv * w, iy * inv * w, iz * inv * w);
  }
  if (!e.alive) return res;
  const mag = Math.sqrt(ix * ix + iy * iy + iz * iz) * inv;
  e.hp -= dmg; e.hitFlash = 0.12;
  if (mag > 320 && !e.t.steadfast) { e.stun = Math.max(e.stun, Math.min(2.2, mag / 700)); e.act = 'idle'; }
  const c = pts[J.CHEST];
  if (res === HIT && dmg > 0) puff(W, c.x, c.y, c.z, 3, '#f4efe4', 40, 3 * e.S);
  if (e.hp <= 0) kill(e, W, src);
  return res;
}

function kill(e, W, src) {
  e.alive = false; e.hp = 0; e.act = 'dead';
  W.lost[e.home]++;
  if (src) src.kills++;
  if (e.held) dropVictim(e);
  e.casting = 0;
  if (e.t.onDeath && DEATHS[e.t.onDeath]) DEATHS[e.t.onDeath](e, W, src);
  if (e.t.rehire && !e.rehired) e.rehireT = e.t.rehire;
  if (e.t.poof) { e.vanished = true; const q = e.body.pts[J.CHEST]; puff(W, q.x, q.y, q.z, 12, '#f4f4f4', 70, 7); SFX.play('poof'); }
  if (e.t.style === 'bomb' && !e.fired) {
    const c = e.body.pts[J.CHEST];
    e.fired = true; explode(W, c.x, c.y, c.z, e.t.dmg, e.t.knock, 100, e);
  }
}

// Volcano map: anyone standing in the lava around the field hops about and burns.
// Outer Space: anyone who falls off the platform drifts away for good.
function lavaBurn(W) {
  if (ENV.platform) for (const u of W.units) if (u.alive && u.P.y < -250) kill(u, W, null);
  if (!ENV.lava) return;
  for (const u of W.units) {
    if (!u.alive || u.burrow) continue;
    const p = u.P, pts = u.body.pts;
    let rate = Math.abs(p.x) < FIELD_X + 60 && p.z > -60 && p.z < FIELD_Z + 60 ? 0 : 160;
    if (!rate && ENV.pools) for (const [x, z, r] of ENV.pools) if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) { rate = 60; break; }
    if (!rate) continue;
    if (Math.min(pts[J.LFOOT].y, pts[J.RFOOT].y) > 4 && p.y > 12 * u.S) continue;
    u.hp -= rate * DT; u.hitFlash = 0.05;
    for (const j of [J.LFOOT, J.RFOOT]) addVel(pts[j], 0, 70, 0);
    if (Math.random() < 0.3) W.parts.push({ kind: 'fire', x: p.x + rand(-6, 6), y: 2, z: p.z + rand(-6, 6), vx: 0, vy: rand(30, 90), vz: 0, life: 0.4, max: 0.4, size: rand(3, 6) });
    if (u.hp <= 0) { kill(u, W, null); SFX.play('sizzle'); }
  }
}

// ---------- special abilities ----------
// Pulses from aura units: songs, drums, prayers, speeches.
function auraPulse(u, W) {
  const kind = u.t.aura, pel = u.P, R0 = u.t.auraR, c = u.body.pts[J.HEAD];
  if (kind === 'bass') { superBass(u, W); return; }
  if (kind === 'revive') { reviveAlly(u, W); return; }
  for (const e of W.units) {
    if (!e.alive || e === u || e.burrow) continue;
    const dx = e.P.x - pel.x, dz = e.P.z - pel.z, d2 = dx * dx + dz * dz;
    if (d2 > R0 * R0) continue;
    const ally = e.team === u.team;
    if (kind === 'inspire' || kind === 'anotherone') { if (ally) e.inspired = 4.5; }
    else if (kind === 'disco') {
      if (!ally && e.stun <= 0) { e.dance = 1.8; e.act = 'idle'; addVel(e.body.pts[J.CHEST], 0, 110 / e.mass, 0); }
    } else if (kind === 'gpu') { if (ally) e.overclock = 4.5; }
    else if (kind === 'quack' && !ally) {
      const d = Math.sqrt(d2) || 1, k = u.t.knock;
      hurt(e, u.t.dmg, dx / d * k, k * 0.65, dz / d * k, null, W, u);
    }
    else if (kind === 'heal' || kind === 'edison') {
      if (ally && e.hp < e.t.hp) {
        e.hp = Math.min(e.t.hp, e.hp + u.t.healAura);
        const q = e.body.pts[J.CHEST];
        glowBits(W, q.x, q.y, q.z, 3, ['#9be8a0', '#e8fff0'], 30, 2.5);
      }
    } else if (kind === 'ward') { if (ally) e.ward = 1.6; }
    else if (kind === 'dream') { if (ally) e.inspired = 5; else { e.peace = 3; e.act = 'idle'; } }
    else if (kind === 'drum' && !ally) {
      const d = Math.sqrt(d2) || 1, k = u.t.knock;
      hurt(e, u.t.dmg, dx / d * k, k * 0.6, dz / d * k, null, W, u);
    }
  }
  if (kind === 'anotherone') {
    glowBits(W, c.x, c.y, c.z, 8, ['#ffd166', '#ffffff', '#ff5fd2'], 50, 2.5);
    if (u.alt) anotherOne(u, W); else SFX.play('strum');
  } else if (kind === 'disco') {
    glowBits(W, c.x, c.y + 20, c.z, 16, ['#ff5fd2', '#5fe3ff', '#ffe45f', '#8cff6b'], 140, 3);
    W.flashes.push({ x: pel.x, y: 4, z: pel.z, life: 0.4, max: 0.4, r: R0, disco: true });
    SFX.play('disco');
  } else if (kind === 'drum') {
    W.flashes.push({ x: pel.x, y: 4, z: pel.z, life: 0.3, max: 0.3, r: R0 });
    W.shake = Math.max(W.shake, 3);
    SFX.play('drum');
  } else if (kind === 'quack') {
    W.flashes.push({ x: pel.x, y: 6, z: pel.z, life: 0.45, max: 0.45, r: R0 });
    W.shake = Math.max(W.shake, 7);
    if (W.callouts) W.callouts.push({ x: pel.x, y: c.y + 30, z: pel.z, life: 1, max: 1, text: 'quack' });
    SFX.play('quack');
  } else if (kind === 'gpu') {
    glowBits(W, c.x, c.y, c.z, 10, ['#76b900', '#c9ff7a'], 60, 2.5);
    W.flashes.push({ x: pel.x, y: 4, z: pel.z, life: 0.4, max: 0.4, r: R0, gpu: true });
    SFX.play('chime');
  } else if (kind === 'edison') {
    // Very impressive-looking results.
    glowBits(W, c.x, c.y + 10, c.z, 24, ['#9be8a0', '#ffffff', '#ffd166'], 90, 3.5);
    W.flashes.push({ x: pel.x, y: 4, z: pel.z, life: 0.5, max: 0.5, r: R0, heal: true });
    SFX.play('chime');
  } else if (kind === 'heal') {
    glowBits(W, c.x, c.y + 6, c.z, 10, ['#9be8a0', '#fff3c4'], 50, 3);
    W.flashes.push({ x: pel.x, y: 4, z: pel.z, life: 0.45, max: 0.45, r: R0, heal: true });
    SFX.play('chime');
  } else if (kind === 'dream') {
    glowBits(W, c.x, c.y + 6, c.z, 14, ['#ffd166', '#ffffff'], 60, 3);
    SFX.play('dream');
  } else if (kind === 'ward') {
    if (u.alt) glowBits(W, c.x, c.y, c.z, 3, ['#9fd8ff', '#e6f6ff'], 20, 2);
  } else {
    glowBits(W, c.x, c.y, c.z, 8, ['#ffd166', '#fff3c4'], 40, 2.5);
    SFX.play('strum');
  }
}

// Nicki Minaj: a cone of bass in front of her that throws everyone in it.
function superBass(u, W) {
  const pel = u.P, R0 = 220;
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow) continue;
    const dx = e.P.x - pel.x, dz = e.P.z - pel.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (d > R0 + e.r || (dx * u.fx + dz * u.fz) / d < 0.55) continue;
    const f = 1 - d / (R0 + e.r) * 0.5, k = u.t.knock * f;
    hurt(e, u.t.dmg * f, (u.fx * 0.7 + dx / d * 0.3) * k, k * 0.55, (u.fz * 0.7 + dz / d * 0.3) * k, null, W, u);
  }
  const h = u.body.pts[J.HEAD];
  W.flashes.push({ x: pel.x + u.fx * 70, y: 20, z: pel.z + u.fz * 70, life: 0.35, max: 0.35, r: 90, bass: true });
  glowBits(W, h.x + u.fx * 20, h.y, h.z + u.fz * 20, 12, ['#ff6fbf', '#ffc2e6'], 120, 3);
  W.shake = Math.max(W.shake, 5);
  SFX.play('bass');
}

// Pastor Hans: brings the nearest fallen ally back at half health.
function reviveAlly(u, W) {
  if (u.clones >= u.t.revives) return;
  const p = u.P, R0 = u.t.auraR;
  let best = null, bd = R0 * R0;
  for (const e of W.units) {
    if (e.alive || e.home !== u.home || e.key === 'mystery') continue;
    const dx = e.P.x - p.x, dz = e.P.z - p.z, d2 = dx * dx + dz * dz;
    if (d2 < bd) { bd = d2; best = e; }
  }
  if (!best) return;
  Object.assign(best, { alive: true, hp: best.t.hp * 0.5, act: 'idle', stun: 0.4, recover: 0, team: best.home, charm: 0, dance: 0, daze: 0, peace: 0, target: null, retarget: 0, anchored: false });
  W.lost[best.home]--;
  u.clones++;
  const c = best.body.pts[J.CHEST];
  glowBits(W, c.x, c.y, c.z, 16, ['#ffd166', '#ffffff'], 70, 3);
  W.flashes.push({ x: c.x, y: c.y, z: c.z, life: 0.4, max: 0.4, r: 40, bolt: true });
  SFX.play('chime');
}
function spawnUnit(W, key, x, z, src) {
  const n = new Unit(key, src.team, Math.round(x), Math.round(z));
  n.home = src.team; n.owner = src; n.fx = src.fx; n.fz = src.fz;
  W.units.push(n);
  if (W.total) W.total[n.home]++;
  return n;
}

// Fish: three little fish at a time, up to a dozen. Software Engineers: one bot at a time, up to three.
function summonUnits(u, W) {
  const n = u.t.summonN || 3, max = u.t.summonMax || 12;
  let mine = 0;
  for (const e of W.units) if (e.alive && e.owner === u) mine++;
  const p = u.P;
  for (let i = 0; i < n && mine < max; i++, mine++) {
    const a = R() * TAU, d = 20 + R() * 25;
    spawnUnit(W, u.t.summon, p.x + dcos(a) * d, p.z + dsin(a) * d, u);
  }
  if (u.key === 'squirrelking') {
    // A royal decree: every subject fights harder for a while.
    for (const e of W.units) if (e.alive && e.owner === u) e.inspired = 5;
    SFX.play('strum');
  }
  if (u.t.summon === 'minibot') { glowBits(W, p.x, 30, p.z, 10, ['#7fff9f', '#c9ffd8'], 40, 2.5); SFX.play('keys'); }
  else { glowBits(W, p.x, 10, p.z, 12, ['#7fd6ff', '#c9f1ff'], 50, 3); SFX.play('bubble'); }
}

// Titan hunters (Levi, thunder spears) go for the biggest Titan within reach of their gear.
function biggestTitan(u, units) {
  const p = u.P;
  let best = null, bs = -1;
  for (const e of units) {
    if (!e.alive || e.team === u.team || e.burrow || e.hidden || !e.t.titan || e.t.colossal) continue;
    const dx = e.P.x - p.x, dz = e.P.z - p.z;
    if (dx * dx + dz * dz > 900 * 900) continue;
    const score = e.t.hp - Math.sqrt(dx * dx + dz * dz);
    if (score > bs) { bs = score; best = e; }
  }
  return best;
}

// Spies pick the most expensive enemy they can see; the nearest one breaks ties.
function mostValuable(u, units) {
  const p = u.P;
  let best = null, bc = -1, bd = Infinity;
  for (const e of units) {
    if (!e.alive || e.team === u.team || e.burrow || e.hidden) continue;
    const dx = e.P.x - p.x, dz = e.P.z - p.z, d = dx * dx + dz * dz;
    if (e.t.cost > bc || (e.t.cost === bc && d < bd)) { bc = e.t.cost; bd = d; best = e; }
  }
  return best;
}

// Mark Zuckerberg: the tongue grabs the target and reels it in.
function tongueGrab(u, W) {
  const T = u.target;
  if (!T || !T.alive || T.burrow) return;
  const pel = u.P, dx = T.P.x - pel.x, dz = T.P.z - pel.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
  if (d > u.t.reach * 1.2 + T.r) return;
  const k = u.t.knock;
  hurt(T, u.t.dmg, -dx / d * k, k * 0.35, -dz / d * k, pel, W, u);
  u.tongueLen = d;
  SFX.play('slurp');
}

// Star Platinum and The World: rapid punches on whoever is in front, then one big one to finish.
function barrageHit(u, W, last) {
  const pel = u.P;
  let best = null, bd = Infinity;
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow) continue;
    const dx = e.P.x - pel.x, dz = e.P.z - pel.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d > u.t.reach * 1.2 + e.r || (dx * u.fx + dz * u.fz) / (d || 1) < 0.3) continue;
    if (d < bd) { bd = d; best = e; }
  }
  if (!last && u.actT < 0.25 && !u.cried) {
    u.cried = true;
    if (W.callouts) W.callouts.push({ x: pel.x, y: u.body.pts[J.HEAD].y + 30, z: pel.z, life: 1.2, max: 1.2, text: u.t.cry });
  }
  if (last) u.cried = false;
  if (!best) return;
  const k = last ? u.t.knock : 60, up = last ? 0.45 : 0.1;
  hurt(best, last ? u.t.dmg * 4 : u.t.dmg, u.fx * k, k * up, u.fz * k, pel, W, u);
  SFX.play(last ? 'thud' : 'hit');
}

// DIO: ZA WARUDO. Every enemy stops for three seconds; blows landed meanwhile all arrive when time resumes.
function zaWarudo(u, W) {
  u.zaCd = 15;
  W.timeStop = { team: u.team, t: 3 };
  for (const e of W.units) if (e.alive && e.team !== u.team && !e.burrow) e.frozen = Math.max(e.frozen, 3);
  if (W.callouts) W.callouts.push({ x: u.P.x, y: u.body.pts[J.HEAD].y + 34, z: u.P.z, life: 1.6, max: 1.6, text: 'zawarudo' });
  SFX.play('zawarudo');
}

// DIO: ROAD ROLLER DA! A road roller drops out of the sky onto the target.
function roadRoller(u, W) {
  u.rollerCd = 18;
  const T = u.target;
  spawnProj(W, 'roller', { x: T.P.x, y: 700, z: T.P.z }, { x: 0, y: -100, z: 0 }, u);
  const p = W.projs[W.projs.length - 1];
  p.dmg = 220; p.knock = 1200;
  if (W.callouts) W.callouts.push({ x: u.P.x, y: u.body.pts[J.HEAD].y + 34, z: u.P.z, life: 1.6, max: 1.6, text: 'roller' });
  SFX.play('whoosh');
}

// Titans: grab the nearest enemy that's light enough to lift; anything heavier just gets punched.
function titanGrab(u, W) {
  const pel = u.P;
  let T = null, bd = Infinity;
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow || e.grabbed) continue;
    const dx = e.P.x - pel.x, dz = e.P.z - pel.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d > u.t.reach * 1.3 + e.r || (dx * u.fx + dz * u.fz) / (d || 1) < 0.2) continue;
    const score = d - (e === u.target ? 30 : 0);
    if (score < bd) { bd = score; T = e; }
  }
  if (!T) return;
  if (T.mass > 4 || T.t.titan) {
    const k = u.t.knock;
    hurt(T, u.t.dmg, u.fx * k, k * 0.6, u.fz * k, pel, W, u);
    W.shake = Math.max(W.shake, 5);
    SFX.play('thud');
    return;
  }
  u.held = T; T.grabbed = u; T.act = 'idle'; T.leaping = false;
  SFX.play('whoosh');
}

// Carries the victim in the right hand, then hurls it.
function holdVictim(u, W) {
  const v = u.held;
  if (!v.alive || u.act !== 'attack' || u.stun > 0 || v.grabbed !== u) { dropVictim(u); return; }
  const pts = v.body.pts;
  if (u.actT >= 0.86 && u.t.eats) {
    // Swallowed whole: gone in a puff of steam, and the Titan heals.
    hurt(v, 9999, 0, 0, 0, null, W, u, PIERCE);
    v.vanished = true;
    const h = u.body.pts[J.HEAD];
    puff(W, h.x, h.y, h.z, 14, '#f4f4f4', 70, 6 * u.S);
    u.hp = Math.min(u.t.hp, u.hp + u.t.eats);
    dropVictim(u);
    SFX.play('slurp');
    return;
  }
  if (u.actT >= 0.86) {
    for (const p of pts) addVel(p, u.fx * 520, 380, u.fz * 520);
    hurt(v, u.t.dmg, 0, 0, 0, null, W, u);
    if (v.alive) v.stun = Math.max(v.stun, 1.6);
    dropVictim(u);
    W.shake = Math.max(W.shake, 4);
    SFX.play('whoosh');
    return;
  }
  const h = u.body.pts[J.RHAND], c = pts[J.CHEST], S = u.S;
  const dx = h.x + u.fx * 3 * S - c.x, dy = h.y - 2 * S - c.y, dz = h.z + u.fz * 3 * S - c.z;
  for (const p of pts) {
    p.x += dx * 0.4; p.y += dy * 0.4; p.z += dz * 0.4;
    p.px = p.x - (p.x - dx * 0.4 - p.px) * 0.3; p.py = p.y - (p.y - dy * 0.4 - p.py) * 0.3; p.pz = p.z - (p.z - dz * 0.4 - p.pz) * 0.3;
  }
  v.stun = Math.max(v.stun, 0.3); v.act = 'idle';
}

function dropVictim(u) {
  if (u.held && u.held.grabbed === u) u.held.grabbed = null;
  u.held = null;
}

// Eren bites his hand: lightning, a shockwave, and the Attack Titan stands where he was.
function titanShift(u, W) {
  u.shifted = true;
  const x = u.P.x, z = u.P.z, t = TYPES[u.t.shift], from = u.t, g = groundH(x, z);
  // The transformation blast: Colossal Titans level the district (friend and foe alike); everyone else just knocks people back.
  const [bR, bDmg, bKnock, all] = t.blast || [140, 50, 900, false];
  W.bolts.push(boltPath({ x, y: 900 + bR * 2, z }, { x, y: g, z }));
  W.flashes.push({ x, y: g + 30, z, life: 0.6 + bR / 600, max: 0.6 + bR / 600, r: bR * 1.6, bolt: true });
  W.shake = Math.max(W.shake, 14 + bR / 25);
  for (const e of W.units) {
    if (!e.alive || e === u || (!all && e.team === u.team) || e.burrow) continue;
    const dx = e.P.x - x, dz = e.P.z - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (d > bR + e.r) continue;
    const f = 1 - d / (bR + e.r) * 0.6;
    hurt(e, bDmg * f, dx / d * bKnock * f, bKnock * 0.55 * f, dz / d * bKnock * f, null, W, u, BLAST);
  }
  if (u.held) dropVictim(u);
  u.key = u.t.shift; u.t = t; u.S = t.S;
  u.body = standBody(x, z, u.S, u.fx >= 0 ? 1 : -1, t);
  u.hp = t.hp; u.mass = u.S * u.S * (t.heavy || 1); u.r = 9 * u.S * Math.sqrt(t.fat || 1);
  u.armorHP = t.armorHP || 0; u.armorOff = false; u.lives = t.lives || 0; u.skT = null;
  Object.assign(u, { act: 'idle', stun: 0, recover: 0.3, cdT: 0.8, leaping: false, anchored: false, target: null, retarget: 0, casting: 0 });
  puff(W, x, g + 40, z, 24 + bR / 10, '#f4f4f4', 160 + bR / 2, 14 + bR / 20);
  if (W.callouts && from.shiftCall !== null) W.callouts.push({ x, y: g + 68 * u.S + 20, z, life: 1.8, max: 1.8, text: from.shiftCall || 'tatakae', color: from.shiftColor, big: bR > 200 });
  if (bR > 200) { SFX.play('boom'); SFX.play('specium'); }
  SFX.play('zap'); SFX.play('roar');
}

// The GPU's beam bounces on to the nearest enemies it hasn't hit yet: ray tracing.
function rayTrace(u, T, W) {
  const struck = [T.id];
  let cur = T;
  for (let i = 1; i < u.t.chain; i++) {
    const c = cur.body.pts[J.CHEST];
    let next = null, bd = 170 * 170;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || struck.includes(e.id)) continue;
      const ex = e.P.x - c.x, ez = e.P.z - c.z, d2 = ex * ex + ez * ez;
      if (d2 < bd) { bd = d2; next = e; }
    }
    if (!next) return;
    struck.push(next.id);
    const q = next.body.pts[J.CHEST], dx = q.x - c.x, dz = q.z - c.z, d = Math.sqrt(dx * dx + dz * dz) || 1, k = u.t.knock;
    hurt(next, u.t.dmg * (0.75 - i * 0.1), dx / d * k, k * 0.3, dz / d * k, null, W, u);
    W.beams.push({ a: cur, b: next, life: 0.15, laser: true, gpu: true, bounce: true });
    sparks(W, q.x, q.y, q.z, 4);
    cur = next;
  }
}

// ---------- abilities ----------
// A unit type can list several abilities: t.skills = [{ id, cd, first, range, min, hp, lock, pose, call, color, ... }].
// Each is on its own cooldown; when one is ready and its conditions hold, the unit stops and casts it (for `lock`
// seconds, in pose `pose`), shouting `call`. SKILLS[id] = { cast(u, W, T, d, s), when(u, W, T, d, s) } does the work.
// Themed factions (aot.js, eic.js, chips.js...) add battle presets, scenarios and sounds here; game.js merges them.
// EXTRA_SFX[name] = (tone, noise) => { ... } uses game.js's synth helpers.
const EXTRA_PRESETS = {}, EXTRA_SCENARIOS = {}, EXTRA_SFX = {};
const SKILLS = {};
// Arm poses while casting, as armPose returns them; k runs 0 -> 1 over the cast.
const CAST_POSES = {
  cross: () => ({ r: [12, 2, 1, 0, 1, 0], l: [10, -2, -5, 0, 0, 1] }),                       // Specium: right forearm up, left across
  L: () => ({ r: [8, 10, 6, 0, 1, 0], l: [10, 2, -2, 0, 0, 1] }),                              // Wide Shot / Metallium: an L
  point: () => ({ r: [20, 4, 3, 1, 0.1, 0], l: [6, -6, -6, 0.6, -0.4, 0] }),                  // one arm straight at the target
  both: () => ({ r: [18, 4, 4, 1, 0.1, 0], l: [18, 4, -4, 1, 0.1, 0] }),                      // both palms forward
  raise: (u, k, t) => ({ r: [4, 18, 7, 0.1, 1, 0], l: [4, 18, -7, 0.1, 1, 0] }),              // both arms up
  head: () => ({ r: [6, 14, 4, 0.2, 1, 0], l: [6, 14, -4, 0.2, 1, 0] }),                      // hands to the forehead (Eye Slugger)
  throw: (u, k) => k < 0.45 ? { r: [-4, 17, 3, -0.3, 1, 0], l: [10, 2, -5, 1, 0, 0] } : { r: [18, 4, 3, 1, 0.1, 0], l: [6, -6, -5, 0.4, -0.6, 0] },
  slam: (u, k) => k < 0.5 ? { r: [2, 18, 6, 0, 1, 0], l: [2, 18, -6, 0, 1, 0] } : { r: [18, -14, 5, 1, -1, 0], l: [18, -14, -5, 1, -1, 0] },
  guard: () => ({ r: [10, 6, 2, 0.2, 1, -0.3], l: [10, 6, -2, 0.2, 1, 0.3] }),                // forearms up in front of the face
  crouch: () => ({ r: [8, -14, 7, 0.4, -1, 0], l: [8, -14, -7, 0.4, -1, 0] }),
  roar: (u, k, t) => ({ r: [6, -2, 10, 0.3, 0.2, 1], l: [6, -2, -10, 0.3, 0.2, -1] }),         // arms flung wide
  chop: (u, k) => ({ r: k < 0.5 ? [-3, 13, 6, -0.5, 1, 0] : [17, -5, 5, 1, -0.7, 0], l: [8, -6, -6, 0.6, -0.5, 0] }),
};
const DEATHS = {};
const HURT_HOOKS = {};
// TICKS[t.tick](u, W, active, T) runs every step for a living unit; STARTS[t.onStart](u, W) once when it first fights.
const TICKS = {};
const STARTS = {};
function runSkills(u, W, T, d) {
  const list = u.t.skills;
  if (u.skFor !== u.t || !u.skT) { u.skT = list.map(s => s.first != null ? s.first : s.cd * (0.25 + R() * 0.5)); u.skFor = u.t; }
  for (let i = 0; i < list.length; i++) if (u.skT[i] > 0) u.skT[i] -= DT;
  if (u.casting > 0) return true;
  if (u.silenced > 0) { u.silenced -= DT; return false; }   // under someone's monopoly: no abilities for a while
  if (u.act === 'attack' || u.recover < 0.6) return false;
  for (let i = 0; i < list.length; i++) {
    const s = list[i], def = SKILLS[s.id];
    if (u.skT[i] > 0 || !def) continue;
    if (s.range && d > s.range + (T ? T.r : 0)) continue;
    if (s.min && d < s.min) continue;
    if (s.hp && u.hp > u.t.hp * s.hp) continue;
    if (s.crowd && enemiesNear(u, W, T.P.x, T.P.z, s.crowdR || 80).length < s.crowd) continue;
    if (def.when && !def.when(u, W, T, d, s)) continue;
    u.skT[i] = s.once ? Infinity : s.cd * (0.9 + R() * 0.2);
    u.casting = s.lock || 0; u.castT = 0; u.castSk = s; u.castPose = s.pose || def.pose || null;
    if (s.call) callout(W, u, s.call, s.color);
    def.cast(u, W, T, d, s);
    return u.casting > 0;
  }
  return false;
}

// Something to happen `t` seconds from now, in battle order (deterministic).
function later(W, t, run) { (W.timers || (W.timers = [])).push({ t, run }); }
function updateTimers(W) {
  if (!W.timers || !W.timers.length) return;
  const due = [];
  for (const k of W.timers) if ((k.t -= DT) <= 0) due.push(k);
  if (due.length) { W.timers = W.timers.filter(k => k.t > 0); for (const k of due) k.run(); }
}

// Words over a unit's head: either a key the painter knows ('tatakae') or the literal text to show.
function callout(W, u, text, color, big) {
  if (!W.callouts) return;
  const h = u.body.pts[J.HEAD];
  W.callouts.push({ x: h.x, y: h.y + 30 * Math.max(1, u.S * 0.6), z: h.z, life: 1.5, max: 1.5, text, color, big });
}

// Enemies of u whose pelvis is within r of (x, z).
function enemiesNear(u, W, x, z, r) {
  const out = [];
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow) continue;
    const dx = e.P.x - x, dz = e.P.z - z;
    if (dx * dx + dz * dz < (r + e.r) ** 2) out.push(e);
  }
  return out;
}
function alliesNear(u, W, x, z, r) {
  const out = [];
  for (const e of W.units) {
    if (!e.alive || e.team !== u.team || e === u) continue;
    const dx = e.P.x - x, dz = e.P.z - z;
    if (dx * dx + dz * dz < (r + e.r) ** 2) out.push(e);
  }
  return out;
}
// Enemies within `width` of the line from (x, z) along unit vector (dx, dz) for `len`, nearest first.
function enemiesOnLine(u, W, x, z, dx, dz, len, width) {
  const out = [];
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow) continue;
    const ex = e.P.x - x, ez = e.P.z - z, along = ex * dx + ez * dz;
    if (along < -e.r || along > len + e.r) continue;
    const side = Math.abs(ex * dz - ez * dx);
    if (side < width + e.r) out.push({ e, along });
  }
  return out.sort((a, b) => a.along - b.along).map(o => o.e);
}
// Pushes e away from (x, z) with strength k (scaled down by mass, like any blow).
function shove(e, x, z, k, up, W, src, dmg, flags) {
  const dx = e.P.x - x, dz = e.P.z - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
  return hurt(e, dmg || 0, dx / d * k, up, dz / d * k, null, W, src, flags);
}
// A straight beam from a point on the caster (`from`, default the chest) through the target, hitting everyone along it.
// o: { dmg, knock, width, extra (length past the target), color, flags, life, from: {x,y,z}, flash }.
function fireBeam(u, W, T, o) {
  const S = u.S, c = u.body.pts[J.CHEST], tc = T.body.pts[J.CHEST];
  const from = o.from || { x: c.x + u.fx * 10 * S, y: c.y - 4 * S, z: c.z + u.fz * 10 * S };
  let dx = tc.x - from.x, dy = tc.y - from.y, dz = tc.z - from.z;
  const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  dx /= L; dy /= L; dz /= L;
  let len = L + (o.extra != null ? o.extra : 200);
  if (dy < 0) len = Math.min(len, (from.y - groundH(tc.x, tc.z)) / -dy + 5);
  const end = { x: from.x + dx * len, y: from.y + dy * len, z: from.z + dz * len };
  const hit = [];
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow) continue;
    const q = e.body.pts[J.CHEST];
    if (segDist(from.x, from.y, from.z, end.x, end.y, end.z, q.x, q.y, q.z) > (o.width || 30) + e.r) continue;
    const k = o.knock || 0;
    hurt(e, o.dmg, dx * k, k * 0.5, dz * k, null, W, u, o.flags || 0);
    hit.push(e);
  }
  W.beams.push({ a: u, from, end, life: o.life || 0.5, specium: true, color: o.color, width: o.beamW });
  if (o.flash !== false) W.flashes.push({ x: end.x, y: Math.max(end.y, 6), z: end.z, life: 0.4, max: 0.4, r: o.flashR || 90, bolt: true });
  W.shake = Math.max(W.shake, o.shake || 5);
  return hit;
}

// The Armoured Titan's plates come off once enough thunder spears (or jaws) have hit them.
function breakArmor(e, W) {
  e.armorOff = true;
  const c = e.body.pts[J.CHEST];
  sparks(W, c.x, c.y, c.z, 24);
  puff(W, c.x, c.y, c.z, 12, '#e8e2d4', 120, 10);
  callout(W, e, 'ARMOUR BROKEN', '#ffb347');
  SFX.play('clank');
}

// Sam Altman: back on his feet, at full health, once per battle.
function rehire(u, W) {
  Object.assign(u, { alive: true, rehired: true, hp: u.t.hp, act: 'idle', stun: 0.3, recover: 0, team: u.home, charm: 0, target: null, retarget: 0, anchored: false });
  W.lost[u.home]--;
  const c = u.body.pts[J.CHEST];
  glowBits(W, c.x, c.y, c.z, 14, ['#ffffff', '#c9f6ff'], 60, 3);
  if (W.callouts) W.callouts.push({ x: c.x, y: c.y + 50, z: c.z, life: 1.4, max: 1.4, text: 'rehired' });
  SFX.play('chime');
}

// DJ Khaled: "Another one." Copies the nearest ally worth 400 gold or less.
function anotherOne(u, W) {
  if (u.clones >= 8) return;
  const p = u.P;
  let best = null, bd = Infinity;
  for (const a of W.units) {
    if (!a.alive || a.team !== u.team || a === u || a.burrow || a.t.cost > 400 || a.key === 'djkhaled' || !ORDER.includes(a.key)) continue;
    const dx = a.P.x - p.x, dz = a.P.z - p.z, d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = a; }
  }
  if (!best) return;
  const b = best.P;
  spawnUnit(W, best.key, b.x - u.fx * 20, b.z + (R() < 0.5 ? -22 : 22), u);
  u.clones++;
  if (W.callouts) W.callouts.push({ x: p.x, y: u.body.pts[J.HEAD].y + 34, z: p.z, life: 1.4, max: 1.4 });
  SFX.play('airhorn');
}

// Miner: travels underground (untargetable) toward the enemy unit furthest back, then pops up.
function burrowStep(u, W) {
  const p = u.P, sign = u.team === 0 ? 1 : -1;
  let best = null, bv = -Infinity;
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow) continue;
    const v = e.P.x * sign;
    if (v > bv) { bv = v; best = e; }
  }
  if (!best) { emerge(u, W); return false; }
  const dx = best.P.x - p.x, dz = best.P.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
  if (d < 28 + best.r) { emerge(u, W); return false; }
  if (!u.burrow) { u.burrow = true; puff(W, p.x, 2, p.z, 10, '#8a6a45', 60, 6); SFX.play('dig'); }
  const step = Math.min(d, 170 * DT), mx = dx / d * step, mz = dz / d * step;
  for (const q of u.body.pts) { q.x += mx; q.z += mz; q.px += mx; q.pz += mz; }
  u.fx = dx / d; u.fz = dz / d; u.target = best; u.anchored = false;
  if (Math.random() < 0.25) puff(W, p.x, 1, p.z, 1, '#8a6a45', 25, 4);
  musclePose(u, false, 1, false, W);
  return true;
}

function emerge(u, W) {
  u.burrow = false; u.emerged = true;
  const p = u.P;
  for (const q of u.body.pts) addVel(q, 0, 260, 0);
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow) continue;
    const dx = e.P.x - p.x, dz = e.P.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (d > 60 + e.r) continue;
    hurt(e, 30, dx / d * 300, 250, dz / d * 300, null, W, u);
  }
  puff(W, p.x, 2, p.z, 14, '#8a6a45', 90, 7);
  SFX.play('dig');
}

// Mega Knight: a high leap at the target, then a slam on landing.
function leap(u, T, d) {
  const pts = u.body.pts;
  if (Math.min(pts[J.LFOOT].y, pts[J.RFOOT].y) - groundH(u.P.x, u.P.z) > 6 * u.S) return;
  const flight = u.t.leapFlight || 0.8, vy = GRAV * flight / 2, vh = d / flight;
  const dx = (T.P.x - u.P.x) / d, dz = (T.P.z - u.P.z) / d;
  for (const q of pts) addVel(q, dx * vh, vy, dz * vh);
  u.leaping = true; u.leapT = 0; u.leapCd = 5;
  SFX.play('whoosh');
}

function checkLanding(u, W) {
  u.leapT += DT;
  const pts = u.body.pts;
  if (u.leapT < 0.25 || Math.min(pts[J.LFOOT].y - groundH(pts[J.LFOOT].x, pts[J.LFOOT].z), pts[J.RFOOT].y - groundH(pts[J.RFOOT].x, pts[J.RFOOT].z)) > 3 * u.S) {
    if (u.leapT > 3) u.leaping = false;
    return;
  }
  u.leaping = false;
  const p = u.P, R0 = u.t.slamR || 110;
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow) continue;
    const dx = e.P.x - p.x, dz = e.P.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (d > R0 + e.r) continue;
    const f = 1 - d / (R0 + e.r) * 0.5, k = 700 * f;
    hurt(e, (u.t.slam || 140) * f, dx / d * k, k, dz / d * k, null, W, u);
  }
  if (u.t.odm) { SFX.play('hit'); return; }   // Scouts land light, blades first
  W.shake = Math.max(W.shake, 9);
  W.flashes.push({ x: p.x, y: 4, z: p.z, life: 0.35, max: 0.35, r: R0 });
  puff(W, p.x, 2, p.z, 14, '#cdbb98', 120, 8);
  SFX.play('slam');
}

// Dragon: a cone of fire in front of the head for as long as `breath` lasts.
function breathe(u, W) {
  const h = u.body.pts[J.HEAD], reach = 115 * u.S;
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow) continue;
    const c = e.body.pts[J.CHEST], dx = c.x - h.x, dz = c.z - h.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (d > reach + e.r || (dx * u.fx + dz * u.fz) / d < 0.7) continue;
    e.hp -= u.t.dmg * DT; e.hitFlash = 0.05;
    addVel(c, u.fx * 40, 10, u.fz * 40);
    if (e.hp <= 0) kill(e, W, u);
  }
  for (let i = 0; i < 2; i++) {
    W.parts.push({ kind: 'fire', x: h.x + u.fx * 12 * u.S, y: h.y, z: h.z + u.fz * 12 * u.S, vx: u.fx * rand(200, 330) + rand(-60, 60), vy: rand(-30, 40), vz: u.fz * rand(200, 330) + rand(-60, 60), life: rand(0.4, 0.6), max: 0.6, size: rand(5, 9) });
  }
}

// Ultraman: each foot that comes down flattens the enemies under it.
function stomp(u, W) {
  const S = u.S;
  for (const side of [0, 1]) {
    const f = u.body.pts[side ? J.RFOOT : J.LFOOT], fy = f.y - groundH(f.x, f.z);
    if (fy > 1.5 * S) { u.footUp[side] = true; continue; }
    if (!u.footUp[side] || fy > 0.3 * S) continue;
    u.footUp[side] = false;
    const R0 = (u.t.stompR || 4.5) * S;
    for (const e of W.units) {
      if (!e.alive || e.team === u.team || e.burrow || e.t.colossal) continue;
      const dx = e.P.x - f.x, dz = e.P.z - f.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d > R0 + e.r) continue;
      hurt(e, u.t.stompDmg || 90, dx / d * 450, 350, dz / d * 450, null, W, u);
      if (u.t.quake && e.alive && !e.t.titan) { e.stun = Math.max(e.stun, u.t.quake); e.act = 'idle'; }
    }
    W.shake = Math.max(W.shake, 3);
    W.flashes.push({ x: f.x, y: 4, z: f.z, life: 0.3, max: 0.3, r: R0 });
    puff(W, f.x, 2, f.z, 8, '#cdbb98', 90, 6);
    SFX.play('slam');
  }
}

// The Specium Ray: a beam from the chest through the target, hitting every enemy along it.
function speciumRay(u, W) {
  const T = u.target && u.target.alive ? u.target : nearestEnemy(u, W.units);
  if (!T) return;
  const S = u.S, c = u.body.pts[J.CHEST], tc = T.body.pts[J.CHEST];
  const from = { x: c.x + u.fx * 10 * S, y: c.y - 4 * S, z: c.z + u.fz * 10 * S };
  let dx = tc.x - from.x, dy = tc.y - from.y, dz = tc.z - from.z;
  const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  dx /= L; dy /= L; dz /= L;
  let len = L + 300;
  if (dy < 0) len = Math.min(len, from.y / -dy);   // the beam stops at the ground
  const end = { x: from.x + dx * len, y: from.y + dy * len, z: from.z + dz * len };
  for (const e of W.units) {
    if (!e.alive || e.team === u.team || e.burrow) continue;
    const q = e.body.pts[J.CHEST];
    if (segDist(from.x, from.y, from.z, end.x, end.y, end.z, q.x, q.y, q.z) > 45 + e.r) continue;
    const k = u.t.knock;
    hurt(e, u.t.dmg, dx * k, k * 0.5, dz * k, null, W, u);
  }
  W.beams.push({ a: u, from, end, life: 0.5, specium: true });
  W.flashes.push({ x: end.x, y: Math.max(end.y, 6), z: end.z, life: 0.4, max: 0.4, r: 120, bolt: true });
  W.shake = Math.max(W.shake, 6);
  SFX.play('specium');
}

function separate(units) {
  const a = units.filter(u => u.alive && !u.burrow && !u.t.colossal && !(u.frozen > 0) && !u.grabbed && !(u.t.fly && u.alive)).sort((p, q) => p.P.x - q.P.x);
  for (let i = 0; i < a.length; i++) {
    const u = a[i], p = u.P;
    for (let j = i + 1; j < a.length; j++) {
      const v = a[j], q = v.P;
      const rr = u.r + v.r;
      if (q.x - p.x > 50) break;
      const dx = q.x - p.x, dz = q.z - p.z, d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (rr - d) / d * 0.5;
      const wu = v.mass / (u.mass + v.mass), wv = 1 - wu;
      for (const k of [J.PELVIS, J.CHEST]) {
        const P1 = u.body.pts[k], P2 = v.body.pts[k];
        P1.x -= dx * push * wu; P1.z -= dz * push * wu;
        P2.x += dx * push * wv; P2.z += dz * push * wv;
      }
    }
  }
}
