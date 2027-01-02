/* The villages and the people who live in them.

   Each isle has one village, on a green beside the path from the beach: Evenfold on Meadow Isle, Twelvebell on
   Cinder Isle, Windrose in Lantern Wood, Longshadow in Saffron Sands, Levelbough in Jade Jungle, Pointmere in Frostfell, Tidemark in Longstrand, Hurdlewick on Patchwork Downs, Tallystone on Cairn Moor. Six people belong to each. Five of them keep
   watch at a den, a broken bridge, a dark ring of lanterns, an unfinished tile court, a balance of sealed pods, a pier of dark lanterns, a field that lies bare or a row of cairns that is not finished, and go home when it is finished: so the village fills up, and its lamps
   come on, as the child and the hatchling go. The sixth keeps the green and never leaves it.

   Every villager offers the same three things:
     a way     directions, said in the isle's own math
     work      their craft, which is their den's idea in everyday form. It teaches the idea, never a puzzle's answer.
     a wonder  a fact or a legend about numbers and shapes. The ones heard are kept in the journal.
   Each village also has one landmark that shows its isle's math: the Fold, the Twin Bells, the Wind Rose, the Shadow Posts, the Bough Balance, the Mere, the Tide Staff, the Twin Pens, the Rain Cairns.

   The first part of this file is plain words and rules, so it can be checked without a browser. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {}, THREE = root.THREE;
  var folk = H.folk = {};

  var VILLAGES = folk.VILLAGES = [
    { isle: 0, name: 'Evenfold', mark: 'the Fold', sign: 'Evenfold. The round green in the middle is called the Fold: one whole, cut five ways.' },
    { isle: 1, name: 'Twelvebell', mark: 'the Twin Bells', sign: 'Twelvebell. One bell rings on every 3rd beat, the other on every 4th. Listen for the beat when they ring together.' },
    { isle: 2, name: 'Windrose', mark: 'the Wind Rose', sign: 'Windrose. The rose on the green has eight points, and the vane above it turns one point at a time. The golden stud marks north.' },
    { isle: 3, name: 'Longshadow', mark: 'the Shadow Posts', sign: 'Longshadow. Three posts stand on the green, and every shadow is twice as long as its post.' },
    { isle: 4, name: 'Levelbough', mark: 'the Bough Balance', sign: 'Levelbough. A great bough hangs level over the green: 3 baskets at one end balance 12 gourds at the other.' },
    { isle: 5, name: 'Pointmere', mark: 'the Mere', sign: 'Pointmere. The frozen pond on the green is the Mere: one whole, cut into 10 strips of 10 squares. A strip is 0.1 of the Mere and a square is 0.01 of it.' },
    { isle: 6, name: 'Tidemark', mark: 'the Tide Staff', sign: 'Tidemark. The Tide Staff on the green has 20 marks, like a pier stood on its end. Its golden ring climbs 12 marks with the rising tide, from 4 up to 16, and sinks 12 again when the tide goes out.' },
    { isle: 7, name: 'Hurdlewick', mark: 'the Twin Pens', sign: 'Hurdlewick. Two sheep pens stand on the green, and each is made of 12 hurdles. The square pen has room for 9 sheep, and the long pen for only 5.' },
    { isle: 8, name: 'Tallystone', mark: 'the Rain Cairns', sign: 'Tallystone. Five cairns stand on the green, one for each of the last five weeks, with a stone for every day that it rained. They have 3, 5, 2, 6 and 4 stones: 20 wet days, or 4 a week if they were shared out fairly.' }
  ];

  /* den: the den this person keeps watch at (none for the keeper of the green).
     look: [robe colour, hat, hat colour, skin]. */
  var FOLK = folk.FOLK = [
    /* ---------- Evenfold, Meadow Isle: fractions ---------- */
    {
      id: 'bram', isle: 0, den: 'den1', name: 'Bram', craft: 'the baker', look: [0xd9c9a8, 'puff', 0xffffff, 0xe8b890],
      work: 'At home I cut one loaf for three hungry children. Three slices exactly the same, and each child gets one third. If one slice is bigger, it is not a third at all, and there are tears.',
      wonders: [
        'Cut a loaf in half, and a half in half again, and again. The pieces get tiny, but you never run out of halves.',
        'The word fraction comes from an old word for broken. A fraction is a piece of something broken into equal parts.'
      ]
    },
    {
      id: 'nell', isle: 0, den: 'den2', name: 'Nell', craft: 'the net-mender', look: [0x4f8aa0, 'straw', 0xe6cf8a, 0xc98a62],
      work: 'My net has four panels, all the same size. Three are mended and one still has a hole: three quarters done, one quarter to go. The bottom number says how many panels there are, the top how many I mean.',
      wonders: [
        'When the top number and the bottom number are the same, you have the whole thing: 4 quarters, 8 eighths and 100 hundredths are each exactly one.',
        'In music, a half note lasts as long as two quarter notes. Musicians count in fractions all day long.'
      ]
    },
    {
      id: 'wim', isle: 0, den: 'den3', name: 'Wim', craft: 'the weaver', look: [0x9a5fb0, 'band', 0xffd24a, 0xe8b890],
      work: 'I wove two blankets the same length. One has 2 wide stripes, the other 4 narrow ones. One wide stripe is exactly as long as two narrow ones, so one half is the same as two quarters.',
      wonders: [
        'One half has many names: 2 quarters, 3 sixths, 50 hundredths. Different cuts, the same length. Walk the rings of the Fold and you can see it under your feet.',
        'Percent means out of a hundred. Fifty percent is 50 hundredths, which is one half by another name.'
      ]
    },
    {
      id: 'odo', isle: 0, den: 'den4', name: 'Odo', craft: 'the carpenter', look: [0x8a5a36, 'cap', 0x4a3a2c, 0xa8724e],
      work: 'A shelf of mine needs five quarter-planks, end to end. Four quarters make one whole plank, so that shelf is one whole plank and one quarter more.',
      wonders: [
        'A fraction can be bigger than one. Seven halves of an apple is three whole apples and a half.',
        'A day and a half, an hour and a quarter, two and a half metres: a whole number with a fraction beside it is called a mixed number.'
      ]
    },
    {
      id: 'pia', isle: 0, den: 'den5', name: 'Pia', craft: 'the pie-maker', look: [0xd9523a, 'puff', 0xfff0cf, 0xe8b890],
      work: 'Half an apple pie and a third of a pear pie on one plate. How much pie is that? I cut both into sixths: 3 sixths and 2 sixths make 5 sixths of a pie.',
      wonders: [
        'Long ago in Egypt, people wrote nearly every fraction with a 1 on top. Three quarters was written as a half and a quarter.',
        'A half, plus a quarter, plus an eighth, plus a sixteenth, and so on for ever, creeps closer and closer to one whole and never goes past it.'
      ]
    },
    {
      id: 'hobb', isle: 0, den: null, name: 'Hobb', craft: 'keeper of the green', look: [0x4f8a4a, 'tall', 0x3d6f3a, 0xc98a62],
      work: 'This green is called the Fold. Every ring is the same whole, cut a different way: into 2, 3, 4, 6 and 12. Stand where the cuts of two rings line up, and you are standing on two names for the same share.',
      wonders: [
        'They say the Elder folded this green from one round leaf: once for halves, and once more for quarters. Folding a leaf into thirds is much harder. Try it with a strip of paper!',
        'Twelve can be shared fairly between 2, 3, 4 or 6. Some say that is why eggs are sold by the dozen, and why a clock has twelve hours.'
      ]
    },
    /* ---------- Twelvebell, Cinder Isle: whole numbers ---------- */
    {
      id: 'kessa', isle: 1, den: 'forge1', name: 'Kessa', craft: 'the brick-maker', look: [0xb5623f, 'cap', 0x5a4a50, 0xa8724e],
      work: 'I stack my bricks in rows of 6. Four rows is 4 sixes: 24 bricks. I never count them one by one. Rows of the same size are made for multiplying.',
      wonders: [
        'Turn a stack on its side and nothing changes: 4 rows of 6 is as many as 6 rows of 4. You can multiply in either order.',
        'Any number times one is itself, and any number times zero is zero. A hundred rows of no bricks is still no bricks.'
      ]
    },
    {
      id: 'dunn', isle: 1, den: 'forge2', name: 'Dunn', craft: 'the oil-seller', look: [0x6a6fb0, 'hood', 0x4a4f8a, 0xe8b890],
      work: 'Twenty jars of lamp oil for four lamps, and every lamp must get the same. That is 5 jars each, with none left over: 20 shared between 4.',
      wonders: [
        'Sharing undoes multiplying. 4 fives make 20, so 20 shared between 4 is 5. Know one and you know the other.',
        'A number can be shared by 3 with nothing left over when its digits add up to a number in the 3 times table. Try 123: 1 + 2 + 3 is 6.'
      ]
    },
    {
      id: 'tarn', isle: 1, den: 'forge3', name: 'Tarn', craft: 'the tiler', look: [0x7d7783, 'band', 0xc8f6ff, 0xc98a62],
      work: 'Two floors to tile: one 12 across, one 18 across. Tiles 6 wide fit both with no cutting. So do tiles 3 wide, or 2. But 6 is the biggest tile that fits both.',
      wonders: [
        'The numbers that go into another with nothing left over are called its factors. 12 has six of them: 1, 2, 3, 4, 6 and 12.',
        'Square numbers have an odd number of factors, and no other numbers do. 9 has three: 1, 3 and 9.'
      ]
    },
    {
      id: 'ivo', isle: 1, den: 'forge4', name: 'Ivo', craft: 'the bead-stringer', look: [0x3f86c8, 'straw', 0xb48cff, 0xa8724e],
      work: 'Seven beads will only make one row of 7, or seven rows of 1. No other equal rows will do it: seven is a prime. Twelve beads are easy: 2 rows of 6, or 3 rows of 4.',
      wonders: [
        'Two is the only even prime. Every even number after it is 2 times something bigger than 1, so it cannot be a prime.',
        'There is no biggest prime. However far you count, there are always more. People have known that for over two thousand years.'
      ]
    },
    {
      id: 'zara', isle: 1, den: 'forge5', name: 'Zara', craft: 'the drummer', look: [0xc8452e, 'band', 0xffd24a, 0xe8b890],
      work: 'I beat my drum on every 2nd step and my sister beats hers on every 5th. We strike together on step 10, and again on step 20: the numbers that are in both our tables.',
      wonders: [
        'Some cicadas stay underground for 13 or 17 years before they come out to sing. Both numbers are primes, and some scientists think that helps them miss their enemies.',
        'Doubling grows fast. Start with 1 and double it ten times: 2, 4, 8, 16, and on up to 1,024.'
      ]
    },
    {
      id: 'orla', isle: 1, den: null, name: 'Orla', craft: 'the bell-warden', look: [0x8a3a3a, 'tall', 0x5a2a30, 0xc98a62],
      work: 'Listen. The high bell rings on every 3rd beat and the low bell on every 4th. Count along the stones: they ring together on the 12th, the first number that is in both tables.',
      wonders: [
        'They say that while the Forge Elder sleeps, its heart beats once for every twelve beats of the bells. Twelve is in the tables of 1, 2, 3, 4, 6 and 12.',
        'Every whole number above 1 is a prime, or is made by multiplying primes, and in only one way: 60 is 2 times 2 times 3 times 5.'
      ]
    },
    /* ---------- Windrose, Lantern Wood: turns and angles ---------- */
    {
      id: 'fenn', isle: 2, den: 'ring1', name: 'Fenn', craft: 'the gate-keeper', look: [0x5a9450, 'straw', 0xd9c08f, 0xe8b890],
      work: 'My gate swings a quarter turn to let the sheep through: a square corner. Two quarter turns, and it points straight back the way it came.',
      wonders: [
        'A square has four corners, and every one is a quarter turn. Walk all the way round a square and you have made one full turn.',
        'A full turn on a skateboard is called a three-sixty, because a full turn is 360 degrees. A half turn is a one-eighty.'
      ]
    },
    {
      id: 'tock', isle: 2, den: 'ring2', name: 'Tock', craft: 'the clock-mender', look: [0x4a5a8a, 'cap', 0xb08a3c, 0xc98a62],
      work: 'The long hand of a clock goes all the way round in an hour: 360 degrees. In five minutes it turns 30 degrees, and in a quarter of an hour it makes a quarter turn: 90.',
      work1: 'The long hand of a clock goes all the way round in an hour: one full turn. In a quarter of an hour it makes a quarter turn, and in half an hour a half turn. Four quarter turns bring it back to the top.',
      wonders: [
        'At 3 o\'clock the hands of a clock make a right angle. At 6 o\'clock they make a straight line: 180 degrees.',
        'Why 360 degrees in a full turn? Some say it is because 360 can be shared in so many ways: by 2, 3, 4, 5, 6, 8, 9, 10 and 12, with nothing left over.'
      ]
    },
    {
      id: 'della', isle: 2, den: 'ring3', name: 'Della', craft: 'the door-maker', look: [0x8c5c4c, 'band', 0x9ff3ea, 0xa8724e],
      work: 'A door on its hinge: from shut to flat against the wall is a half turn, 180 degrees. Open it 70 degrees and there are 110 left to go. The two always make 180.',
      work1: 'A door on its hinge: from shut to flat against the wall is a half turn. Open it a quarter turn, and there is a quarter turn left to go. The two always make a half turn.',
      wonders: [
        'Two straight lines that cross make four angles, and the ones facing each other are always equal. Cross two sticks and see.',
        'All the way round a point is 360 degrees, however you slice it. Cut a cake into 8 equal slices and each one is 45 degrees at its tip.'
      ]
    },
    {
      id: 'rafe', isle: 2, den: 'ring4', name: 'Rafe', craft: 'the roofer', look: [0x6f7a6c, 'hood', 0x4f5f4c, 0xe8b890],
      work: 'Every roof I build is a triangle. If the two bottom corners are 40 degrees each, the peak must be 100. The three corners of a triangle always make 180 together.',
      work1: 'Every roof I build is a triangle. Put its three corners together and they always make a half turn: a straight line. Make one corner wider, and the others must get narrower.',
      wonders: [
        'Tear the three corners off a paper triangle and lay them side by side. They always make a straight line: 180 degrees.',
        'Make a triangle from three sticks and it cannot be pushed out of shape. A square made of four sticks can. That is why bridges and roofs are full of triangles.'
      ]
    },
    {
      id: 'lark', isle: 2, den: 'ring5', name: 'Lark', craft: 'the mirror-polisher', look: [0x3f8a8a, 'puff', 0xcfeaff, 0xc98a62],
      work: 'My friend and I stand the same distance from a wall. To bounce a ball to my friend, I aim at the spot on the wall halfway between us. It leaves the wall at the same angle it came in.',
      wonders: [
        'A still pond is a mirror. Light bounces off it at the same angle it came in, which is why the trees in the water look upside down.',
        'A mirror line cuts a shape into two halves that match. A square has four mirror lines, and a circle has more than you could ever count.'
      ]
    },
    {
      id: 'rosa', isle: 2, den: null, name: 'Rosa', craft: 'keeper of the rose', look: [0x2f6f66, 'tall', 0x275c58, 0xe8b890],
      work: 'The Wind Rose has eight points, each a half quarter turn from the next: 45 degrees. North, east, south and west are a quarter turn apart. Watch the vane: eight steps bring it all the way round.',
      work1: 'The Wind Rose has eight points, each half a quarter turn from the next. North, east, south and west are a quarter turn apart. Watch the vane: eight steps bring it all the way round.',
      wonders: [
        'They say the Elder of the Wood turns over once in its sleep each night: one full turn, 360 degrees, and never a degree more.',
        'Bees build their combs from six-sided cells. Only three shapes with equal sides and equal corners fit together with no gaps: triangles, squares and hexagons.'
      ]
    },
    /* ---------- Longshadow, Saffron Sands: ratios and percent ---------- */
    {
      id: 'sana', isle: 3, den: 'court1', name: 'Sana', craft: 'the dye-mixer', look: [0x3f5fae, 'wrap', 0xe6cf8a, 0xa8724e],
      work: 'My blue dye is 1 jar of indigo for every 3 jars of water. For the big pot I use 4 jars of indigo, so I need 12 jars of water. More dye, and just the same blue.',
      wonders: [
        'Mix 1 pot of blue with 2 of yellow, or 2 pots of blue with 4 of yellow, and you get the same green. It is the mix that makes the colour, not how much there is.',
        'A flag that is 2 long for every 1 high has the same shape whether it is as small as your hand or as big as a sail.'
      ]
    },
    {
      id: 'jalil', isle: 3, den: 'court2', name: 'Jalil', craft: 'the cook', look: [0xd9c9a8, 'cap', 0xb5563c, 0xc98a62],
      work: 'My flatbread is 2 cups of flour for every 1 cup of water: 3 cups in all. For the whole village I use 20 cups of flour and 10 of water. That is 30 cups, and it tastes just the same.',
      wonders: [
        'A recipe for 4 people will feed 8 if you double everything in it. Double only the salt, and you will be sorry.',
        'A ratio can be written with two dots. 2:1 means 2 for every 1, and 4:2 is the very same mix.'
      ]
    },
    {
      id: 'omar', isle: 3, den: 'court3', name: 'Omar', craft: 'the camel-driver', look: [0xc98a4a, 'wrap', 0xf4ead2, 0x8a5a3c],
      work: 'Six camels drink 30 buckets of water, so each camel drinks 5. Once I know how much is for one, I know how much is for 4, or for 40.',
      wonders: [
        'A speed is a ratio too: so far for each hour. A camel walks about 5 kilometres for each hour, all day long.',
        'Sit still and count your heartbeats for one minute. Most children count between 70 and 100: so many beats for each minute.'
      ]
    },
    {
      id: 'nadia', isle: 3, den: 'court4', name: 'Nadia', craft: 'the tile-maker', look: [0x3f9a94, 'band', 0xf2b233, 0xc98a62],
      work: 'Of every hundred tiles I fire, about 10 crack in the kiln. That is 10 percent. So of 200 tiles I expect to lose 20, and of 50 tiles, 5.',
      work1: 'Of every 10 tiles I fire, about 1 cracks in the kiln. So of 20 tiles I expect to lose 2, and of a hundred tiles, 10.',
      wonders: [
        'Percent means for each hundred. The sign for it began as a quick way of writing two old words: per cento.',
        'One half is 50 percent, one quarter is 25 percent and one tenth is 10 percent. Those three are worth knowing by heart.'
      ]
    },
    {
      id: 'kito', isle: 3, den: 'court5', name: 'Kito', craft: 'the merchant', look: [0x8c4a8c, 'wrap', 0xffd24a, 0xa8724e],
      work: 'A lamp costs 40 coins, and today everything is 25 percent off. 25 percent of 40 is 10, so today the lamp costs 30.',
      work1: 'A lamp costs 40 coins, and today everything is half price. Half of 40 is 20, so today the lamp costs 20.',
      wonders: [
        '10 percent of any number is easy to find: share it by 10. 10 percent of 250 is 25.',
        '50 percent of 8 is the same as 8 percent of 50: both are 4. Try it with any two numbers you like.'
      ]
    },
    {
      id: 'zahir', isle: 3, den: null, name: 'Zahir', craft: 'keeper of the posts', look: [0xb5763f, 'tall', 0x7a4a2a, 0x8a5a3c],
      work: 'Three posts stand here: 1, 2 and 3 paces tall. Look at their shadows: 2, 4 and 6 paces long. Each shadow is twice as long as its post, because one sun shines on them all.',
      wonders: [
        'They say a traveller once measured a great pyramid without climbing it. He waited until his own shadow was as long as he was tall, and then he measured the pyramid\'s shadow.',
        'A map is the land made small. If 1 finger on the map is 100 paces on the ground, then 3 fingers are 300 paces.'
      ]
    },
    /* ---------- Levelbough, Jade Jungle: unknown numbers ---------- */
    {
      id: 'tavi', isle: 4, den: 'bal1', name: 'Tavi', craft: 'the fruit-seller', look: [0xd9722e, 'leaf', 0x3fa055, 0x8a5a3c],
      work: 'A bag of mangoes and 3 loose ones cost the same as 8 loose ones. Take 3 loose mangoes off each side of the bargain, and I know the bag holds 5 without ever opening it.',
      wonders: [
        'A number you do not know yet can still be worked with. Give it a name, any name: a pod, a box, or a letter such as x.',
        'Whatever you do to one pan of a level balance, do to the other, and it stays level. That one rule solves a thousand puzzles.'
      ]
    },
    {
      id: 'mako', isle: 4, den: 'bal2', name: 'Mako', craft: 'the rope-maker', look: [0x6a8a4a, 'band', 0xffd24a, 0xa8724e],
      work: 'Three coils of my rope, all the same, reach 12 paces laid end to end. Share the 12 paces between the 3 coils, and each coil must be 4 paces long.',
      wonders: [
        'Multiplying and sharing undo each other. If 3 of something make 12, then one of them is 12 shared by 3.',
        'A ladder, a fence and a honeycomb each repeat one length many times. Count the repeats, measure the whole, and you know the one.'
      ]
    },
    {
      id: 'lio', isle: 4, den: 'bal3', name: 'Lio', craft: 'the ferryman', look: [0x3f6fa0, 'straw', 0xd9c08f, 0xc98a62],
      work: 'My raft carries 2 barrels and 4 sacks, and that is as heavy as 14 sacks. Put the 4 sacks ashore and the 2 barrels weigh 10 sacks. So one barrel weighs as much as 5 sacks.',
      wonders: [
        'Think of a number, double it and add 4. Tell me what you get, and I can find your number: I take away the 4, then halve what is left.',
        'To undo two steps, undo the last one first. You take off your shoes before your socks.'
      ]
    },
    {
      id: 'suri', isle: 4, den: 'bal4', name: 'Suri', craft: 'the honey-gatherer', look: [0xd9a83a, 'hood', 0xb5763f, 0x8a5a3c],
      work: 'Two jars of honey and 3 spoonfuls weigh the same as one jar and 9 spoonfuls. Take a jar from each side, then 3 spoonfuls from each side: one jar holds 6 spoonfuls.',
      wonders: [
        'When the same thing lies on both sides, it can be taken from both and nothing is upset. Two friends who each give back one mango are still even.',
        'The equals sign is two short lines side by side. The man who first used it, nearly 500 years ago, wrote that no two things can be more equal.'
      ]
    },
    {
      id: 'benno', isle: 4, den: 'bal5', name: 'Benno', craft: 'the basket-weaver', look: [0x8c5c8c, 'cap', 0xc9b078, 0xe8b890],
      work: 'I pack 3 baskets, and each holds a melon and 2 limes. That is 3 melons and 6 limes in all. Whatever is in one basket, there are 3 times as many of it altogether.',
      wonders: [
        'Three bags that each hold 2 red beads and 1 blue hold 6 red and 3 blue in all. Count bag by bag or colour by colour: the total is the same.',
        'Twelve eggs in 2 boxes makes 6 in each box. Sharing the whole is the same as sharing every part of it.'
      ]
    },
    {
      id: 'ama', isle: 4, den: null, name: 'Ama', craft: 'keeper of the bough', look: [0x2f8a6a, 'tall', 0x1f5a48, 0xa8724e],
      work: 'The great bough hangs level: 3 baskets at one end, 12 gourds at the other. So each basket weighs as much as 4 gourds. Nobody has ever opened a basket to check, and nobody needs to.',
      wonders: [
        'They say the Elder of the Jungle once weighed the moon against a pan of stars, and has been working out the answer in its sleep ever since.',
        'The word algebra comes from the name of a book about restoring and balancing, written in Baghdad about twelve hundred years ago.'
      ]
    },
    /* ---------- Pointmere, Frostfell: decimals and place value ---------- */
    {
      id: 'inga', isle: 5, den: 'frost1', name: 'Inga', craft: 'the candle-maker', look: [0xc0443a, 'hood', 0xf0e2c8, 0xe8b890],
      work: 'I mark ten equal parts on every candle. When one part has burned, a tenth of the candle is gone: 0.1 of it. When seven have burned, 0.7 of it is gone, and it is nearly bedtime.',
      wonders: [
        'The word decimal comes from an old word for a tenth. A decimal is just that: tenths, then tenths of tenths, then tenths of those.',
        'About nine tenths of an iceberg is hidden under the water. Only the tip shows above the sea: roughly 0.1 of all that ice.'
      ]
    },
    {
      id: 'aksel', isle: 5, den: 'frost2', name: 'Aksel', craft: 'the ski-maker', look: [0x5a9450, 'puff', 0xd9523a, 0xc98a62],
      work: 'A ski for you should be 1.2 metres long: one whole metre and 2 tenths of the next. Count it all in tenths and there are 12 of them, because the first metre alone is 10 tenths.',
      wonders: [
        'In 11.1 every digit is a 1, yet each is worth ten times the one on its right: a ten, a one and a tenth. The rule does not stop at the point.',
        'The metric system counts in tens, as our numbers do. So turning metres into centimetres only slides the digits along: 1.2 metres is 120 centimetres.'
      ]
    },
    {
      id: 'runa', isle: 5, den: 'frost3', name: 'Runa', craft: 'the book-binder', look: [0x7a5a9a, 'cap', 0x4a3a66, 0xa8724e],
      work: 'Every book I bind has 100 pages, in 10 chapters of 10. A page is one hundredth of the book: 0.01 of it. A chapter is 0.1 of it. Read 3 chapters and 4 pages, and you are 0.34 of the way through.',
      wonders: [
        'Money is often cut into hundredths: 100 cents make a dollar or a euro, and 100 pence make a pound. A price of 2.35 is 2 whole ones and 35 hundredths of another.',
        'Sprint races are timed to hundredths of a second. In 2009 a sprinter ran 100 metres in 9.58 seconds: 9 whole seconds, 5 tenths and 8 hundredths.'
      ]
    },
    {
      id: 'sten', isle: 5, den: 'frost4', name: 'Sten', craft: 'the tailor', look: [0x2f7f8a, 'band', 0xffd24a, 0xe8b890],
      work: 'Old folk ask for half a metre of cloth, and their grandchildren for 0.5 of a metre. I cut both the same: 5 tenths is half of 10 tenths. For a quarter, tenths will not do, so I count in hundredths.',
      wonders: [
        'A decimal is a fraction in disguise. Read it by its last place and the disguise comes off: 0.3 is 3 tenths, and 0.37 is 37 hundredths.',
        'Some fractions never settle down as decimals. Share 1 by 3 and you get 0.333 and so on, with threes for ever and never a last digit to write.'
      ]
    },
    {
      id: 'marit', isle: 5, den: 'frost5', name: 'Marit', craft: 'the snow-measurer', look: [0xd9a23a, 'hood', 0x2f5f58, 0x8a5a3c],
      work: 'The snow at my pole was 0.6 of a metre deep, and 0.7 of a metre more has fallen since. I add the tenths: 6 and 7 make 13, and 10 tenths make a whole metre. Now it is 1.3 metres deep.',
      wonders: [
        'To add decimals, line up their points, one above the other. Then tenths meet tenths and hundredths meet hundredths, and nothing goes astray.',
        'The trip counter in a car ticks up a tenth of a kilometre at a time. After 12.9 it never shows 12.10 but 13.0 instead: ten tenths roll over into one more whole.'
      ]
    },
    {
      id: 'edda', isle: 5, den: null, name: 'Edda', craft: 'keeper of the mere', look: [0x34588f, 'tall', 0x24406e, 0xc98a62],
      work: 'This frozen pond is the Mere: one whole, cut into 10 strips, so a strip is 0.1 of the Mere. Each strip is cut into 10 squares, 100 squares in all, so a square is 0.01 of the Mere.',
      wonders: [
        'They say the Elder of the Frost scored this mere with one claw: nine strokes each way. Nine cuts make ten strips, and ten strips of ten make a hundred squares. Count them!',
        'Over 400 years ago a little book called The Tenth taught sums in tenths and hundredths. It had no point: a tiny ringed number marked each place. The point caught on later.'
      ]
    },
    /* ---------- Tidemark, Longstrand: adding and subtracting along a number line ---------- */
    {
      id: 'kerra', isle: 6, den: 'leap1', name: 'Kerra', craft: 'the cockle-gatherer', look: [0x3f8f96, 'straw', 0xd9c27a, 0xc98a62],
      work: 'I had 45 cockles in my basket and raked up 32 more. I count on in tens first, 55, 65, 75, and then in ones, 76, 77. That makes 77 cockles, and not one of them counted twice.',
      wonders: [
        'Adding can be done in any order: 3 and 48 come to the same as 48 and 3. So start from the bigger number and count on the smaller one. It is far less work.',
        'The plus sign and the minus sign are over 500 years old. They were first printed in 1489, in a German book of sums for merchants.'
      ]
    },
    {
      id: 'corin', isle: 6, den: 'leap2', name: 'Corin', craft: 'the lamp-lighter', look: [0xb0503a, 'cap', 0x2f4f7a, 0xe8b890],
      work: 'There are 64 lamps along the strand, and I have lit 22 of them. To know how many are left I count back: two tens, to 54 and 44, then two ones, to 43 and 42. So 42 lamps to go.',
      wonders: [
        'To check a take-away sum, add back. If 64 take away 22 is 42, then 42 and 22 must make 64 again. Adding and taking away undo each other.',
        'A thermometer is a number line stood on its end. Below zero its numbers carry a minus sign: minus 5 is colder than minus 2, though 5 is more than 2.'
      ]
    },
    {
      id: 'pell', isle: 6, den: 'leap3', name: 'Pell', craft: 'the shell-seller', look: [0xe0b04a, 'band', 0xff8fb0, 0xa8724e],
      work: 'A string of shells costs 98 pebbles, and nobody likes counting out 98. So you hand me a hundred and I hand 2 back. Adding 98 is adding 100 and then taking 2 away.',
      wonders: [
        'The Romans wrote 9 as IX: one before ten. Four was IV, one before five. It is the trick of leaping past and stepping back, and it is two thousand years old.',
        'Shopkeepers used to give change by counting on, from the price up to the coin you handed over. From 98 up to 100 is 2, and that is your change.'
      ]
    },
    {
      id: 'isla', isle: 6, den: 'leap4', name: 'Isla', craft: 'the sail-maker', look: [0xf0e6d0, 'wrap', 0x4f7fe0, 0x8a5a3c],
      work: 'A sail must reach from mark 47 on the mast up to mark 82. I count up: 3 to reach 50, then 30 more to 80, then 2 more. 3 and 30 and 2 make 35, so I cut the cloth 35 marks long.',
      wonders: [
        'A difference does not mind which way you walk. From 47 up to 82 is 35, and from 82 back down to 47 is 35 as well.',
        'The highest mountain on Earth stands 8,849 metres above the sea, and the deepest trench lies about 10,900 metres below it. From one to the other is nearly 20 kilometres.'
      ]
    },
    {
      id: 'gwen', isle: 6, den: 'leap5', name: 'Gwen', craft: 'the harbour-master', look: [0x33507e, 'hood', 0xf2e6cc, 0xd9a878],
      work: 'When the boats bring in 88 fish I chalk up about 90. It lies between 80 and 90, and it is only 2 from 90 but 8 from 80. The nearest ten is near enough for a chalkboard.',
      wonders: [
        'People round numbers all day long. A crowd of 48,712 becomes about 50,000 in the news, and a walk of 1,950 steps becomes about 2,000.',
        'A number that ends in 5 stands exactly halfway between two tens. Most people agree to round it up, so 85 becomes 90. That is a rule of manners, not of distance.'
      ]
    },
    {
      id: 'morwen', isle: 6, den: null, name: 'Morwen', craft: 'keeper of the staff', look: [0x2f5fae, 'tall', 0x1b3a70, 0xc98a62],
      work: 'This is the Tide Staff: 20 marks up a pole, like a pier stood on its end. At low tide the golden ring rests on mark 4. The tide lifts it 12 marks, and 4 and 12 make 16. Then the sea goes out, and 16 take away 12 leaves 4 again.',
      wonders: [
        'They say the Elder of the Tides breathes in for six hours and out for six, and that the sea follows its breath up the strand and back down again.',
        'On many shores the sea rises and falls twice every day. Harbours read it from a staff like ours, and in one bay in Canada it can climb 16 metres between low tide and high.'
      ]
    },
    /* ---------- Hurdlewick, Patchwork Downs: area and perimeter ---------- */
    {
      id: 'tilly', isle: 7, den: 'sow1', name: 'Tilly', craft: 'the seed-sower', look: [0x6fa04a, 'straw', 0xe6cf8a, 0xe8b890],
      work: 'I plant cabbages in rows. This bed has 4 rows, with 6 cabbages in every row, so I do not count them one by one: 4 times 6 is 24 cabbages. Count one row, count the rows, and multiply.',
      wonders: [
        'An egg box is rows of eggs: 2 rows of 6 make 12. Turn the box round and it is 6 rows of 2, and still 12. Rows times the number in a row comes out the same either way.',
        'A chessboard has 8 rows of 8 squares, which is 64 squares. Nobody has to count them one at a time.'
      ]
    },
    {
      id: 'garth', isle: 7, den: 'sow2', name: 'Garth', craft: 'the turf-cutter', look: [0x8a6a44, 'cap', 0x5a4432, 0xa8724e],
      work: 'I cut turf for lawns. This pile will cover 30 square paces, and the lawn is 5 paces across. So I share 30 by 5: the turf will reach 6 paces along it, and not a pace more.',
      wonders: [
        'Multiplying and sharing undo each other. If 5 rows of 6 make 30, then 30 shared into rows of 5 must give 6 rows. Every times table fact hides two sharing facts.',
        'A square metre is a square one metre along each side. A square kilometre is a thousand metres along each side, so it holds a million square metres, not a thousand.'
      ]
    },
    {
      id: 'wat', isle: 7, den: 'sow3', name: 'Wat', craft: 'the hurdle-maker', look: [0xc9a05a, 'band', 0xd9523a, 0xc98a62],
      work: 'I weave hurdles: lengths of fence, each one pace long. For a pen 4 paces by 3, I walk round it in my head: 4 and 3 and 4 and 3. That is 14 hurdles, and the gate is one of them.',
      wonders: [
        'The word perimeter comes from two Greek words that mean measure around. It is the length of the walk all the way round a shape.',
        'A playing field 100 metres long and 60 metres wide is 320 metres round. Run round it three times and you have run nearly a kilometre.'
      ]
    },
    {
      id: 'mabel', isle: 7, den: 'sow4', name: 'Mabel', craft: 'the shepherd', look: [0xf0ece0, 'hood', 0x7a8a5a, 0xd9a878],
      work: 'Twenty hurdles make me a pen. Set out 9 paces by 1, they have room for 9 sheep. Set out 6 by 4, room for 24. Set out 5 by 5, room for 25. I count my sheep first, and then I choose.',
      wonders: [
        'Of all the shapes that one length of fence can go round, the circle holds the most ground. Of all the rectangles, it is the square.',
        'Bees build their cells with six sides. Six-sided cells fit together with no gaps, and take less wax for the room they hold than squares or triangles would.'
      ]
    },
    {
      id: 'posy', isle: 7, den: 'sow5', name: 'Posy', craft: 'the quilt-maker', look: [0xc0609a, 'wrap', 0x6f9cf0, 0x8a5a3c],
      work: 'This quilt is for a bed in a corner, so it has a bend in it, like the letter L. I sew it as two plain pieces, 6 squares by 2 and 2 squares by 3, and count each: 12 and 6. The whole quilt is 18 squares.',
      wonders: [
        'To find the floor of a whole house, builders measure each room as a rectangle and add the rooms together. A shape that looks hard is often a few easy shapes side by side.',
        'A triangle with a square corner is half of a rectangle. Cut a rectangle from corner to corner and you get two of them, exactly alike.'
      ]
    },
    {
      id: 'hazel', isle: 7, den: null, name: 'Hazel', craft: 'keeper of the pens', look: [0x5f8f3a, 'tall', 0x3a5a24, 0xe8b890],
      work: 'These are the Twin Pens. Each is made of 12 hurdles, and a hurdle is one pace long. The square pen is 3 paces by 3, with room for 9 sheep. The long pen is 5 paces by 1, with room for only 5. Count the hurdles, then count the squares.',
      wonders: [
        'They say the Elder of the Fields sleeps curled up as round as it can, because a round shape needs the least edge to hold the most dragon.',
        'An acre was once the land a team of oxen could plough in a day: a strip one furlong long, which means one furrow long, and a tenth as wide.'
      ]
    },
    /* ---------- Tallystone, Cairn Moor: graphs, the mean and the median ---------- */
    {
      id: 'ewan', isle: 8, den: 'stack1', name: 'Ewan', craft: 'the tally-keeper', look: [0x6a7a8a, 'cap', 0x4a4f5c, 0xe8b890],
      work: 'I count the sheep as they come through the gate: four strokes on my slate, and the fifth across them like a bar. When the count is done I stack a cairn as tall as the count, so that anyone on the hill can read it.',
      wonders: [
        'People kept tallies long before they wrote words. A bone found in Africa has 29 notches cut into it, and it is more than forty thousand years old. Somebody was counting something.',
        'A bar graph turns numbers into heights, so that your eyes can do the comparing. You can see which is most from right across a field, long before you could read the numbers.'
      ]
    },
    {
      id: 'robin', isle: 8, den: 'stack2', name: 'Robin', craft: 'the bird-counter', look: [0xb0503a, 'hood', 0x7a5a3c, 0xc98a62],
      work: 'I keep a cairn for each kind of bird I see from this hide. Ask me which bird comes most and I do not open my book: I look for the tallest cairn. Ask how many more larks than rooks, and I count the stones between their tops.',
      wonders: [
        'Every winter, many thousands of people count the birds in their gardens for one hour and send the numbers in. Added together, the counts show which birds are thriving and which need help.',
        'Every bar of a graph must start from the same level. Two cairns can only be set against each other if they stand on the same flat floor.'
      ]
    },
    {
      id: 'fergus', isle: 8, den: 'stack3', name: 'Fergus', craft: 'the peat-cutter', look: [0x5a4a3a, 'band', 0xd9523a, 0xa8724e],
      work: 'I cut hundreds of peats in a day, and nobody has stones enough for that. So on my cairn one stone stands for 10 peats, and six stones say 60. When you read a graph, look for its key first: it tells you what one stone is worth.',
      wonders: [
        'On a map, one small picture of a tree can stand for a whole forest, and one dot for a city of a million people. The key in the corner says what each mark is worth.',
        'Roman numbers use a key as well: V stands for five, X for ten, C for a hundred and M for a thousand. MMC is only three letters long, and it says 2100.'
      ]
    },
    {
      id: 'elsie', isle: 8, den: 'stack4', name: 'Elsie', craft: 'the berry-picker', look: [0x6a4a8c, 'straw', 0xe6cf8a, 0xd9a878],
      work: 'Three of us pick bilberries, and we share alike. Today we filled 3 baskets, 5 and 7. That is 15 in all, and 15 shared between 3 is 5 each. So whoever picked 7 gives 2 to whoever picked 3, and we all go home with a fair share.',
      wonders: [
        'The mean is a balance point. Set your numbers along a plank as weights, and the mean is the one place where the plank could rest on a stone and stay level.',
        'A batting average is a mean: everything a player has scored, shared out evenly over their turns at bat. One great day lifts it a little, and one bad day pulls it down a little.'
      ]
    },
    {
      id: 'tam', isle: 8, den: 'stack5', name: 'Tam', craft: 'the waller', look: [0x7a8a6a, 'wrap', 0xc9b078, 0x8a5a3c],
      work: 'Before I build a wall I lay my stones out in a row, from the smallest to the biggest. Ask me for a middling stone and I count in from both ends until my two hands meet. A heap has no middle. Only a row in order has one.',
      wonders: [
        'The median cares about order, not about size. If the tallest person in a line grew as tall as a house, the person in the middle of the line would still be the same person.',
        'When the pay of a whole country is reported, it is often the median. A few very rich people pull the mean up a long way, but they cannot move the middle.'
      ]
    },
    {
      id: 'greta', isle: 8, den: null, name: 'Greta', craft: 'keeper of the cairns', look: [0x6f5a8a, 'tall', 0x4a3a66, 0xe8b890],
      work: 'These are the Rain Cairns. Each week I stack one stone for every day that it rains. The last five weeks stand at 3, 5, 2, 6 and 4 stones: 20 wet days out of 35. Shared out fairly, that is 4 wet days a week.',
      wonders: [
        'They say the Elder of the Stones once stacked every stone on the moor into one cairn to see how many there were, lost count near the top, and lay down to think about it.',
        'Walkers have built cairns for thousands of years to mark the way over high ground. In mist you walk from one cairn to the next, and many walkers add a stone as they pass.'
      ]
    }
  ];
  folk.byId = {};
  FOLK.forEach(function (v) { folk.byId[v.id] = v; });
  /* A wonder's name in a saved game: who tells it, and whether it is their first or second. */
  folk.wonderId = function (v, n) { return v.id + '.' + n; };
  folk.WONDERS = FOLK.reduce(function (s, v) { return s + v.wonders.length; }, 0);

  /* The numbers the three landmarks are built from.
     The Fold's rings, from the middle out, are cut into this many equal parts. Each number divides twelve, so every cut lies on a cut of the outermost ring.
     The Twin Bells ring on every 3rd and every 4th beat of a round of twelve. The Wind Rose has eight points. */
  folk.FOLD = [2, 3, 4, 6, 12];
  folk.BELLS = [3, 4];
  folk.BEATS = 12;
  folk.ROSE = 8;
  /* The Shadow Posts are this many paces tall, and each shadow is this many times as long as its post. */
  folk.POSTS = [1, 2, 3];
  folk.SHADOW = 2;
  /* The Bough Balance hangs level with this many baskets at one end and this many gourds at the other. */
  folk.BOUGH = { baskets: 3, gourds: 12 };
  /* The Mere is cut into this many strips, and every strip into this many squares: a hundred squares in all. */
  folk.MERE = { strips: 10, squares: 10 };
  /* The Tide Staff has this many marks, and its golden ring goes up from the low mark to the high one and down again. */
  folk.TIDE = { marks: 20, low: 4, high: 16 };
  /* The Twin Pens are each made of this many hurdles, one pace long: a square pen and a long one, so many paces by so many. */
  folk.PENS = { hurdles: 12, square: [3, 3], long: [5, 1] };
  /* On Patchwork Downs the way is told in hurdles of fence: the ring path is 100 hurdles round, and a stretch of it is as long as the fence round a plot so many across and so many up. */
  folk.FENCES = { 10: [3, 2], 30: [10, 5], 50: [20, 5] };
  /* The Rain Cairns have this many stones: one cairn for each of the last five weeks, and a stone for every day that it rained. */
  folk.RAIN = { h: [3, 5, 2, 6, 4], days: 7 };
  /* Where the ring stands after so many seconds: it climbs from the low mark to the high one and sinks again, once every 48 seconds. */
  folk.tideAt = function (t) { var T = folk.TIDE; return T.low + (T.high - T.low) * (0.5 - 0.5 * Math.cos(t * Math.PI * 2 / 48)); };

  /* A saved game's record of the villagers: who has been met, and which wonders have been heard. */
  folk.fresh = function () { return { met: [], wonders: [] }; };
  folk.mend = function (s) {
    var out = folk.fresh(), known = {};
    FOLK.forEach(function (v) { v.wonders.forEach(function (w, n) { known[folk.wonderId(v, n)] = true; }); });
    if (s && Array.isArray(s.met)) s.met.forEach(function (id) { if (folk.byId[id] && out.met.indexOf(id) < 0) out.met.push(id); });
    if (s && Array.isArray(s.wonders)) s.wonders.forEach(function (id) { if (known[id] && out.wonders.indexOf(id) < 0) out.wonders.push(id); });
    return out;
  };
  /* The next wonder this person will tell: the first one not yet heard, or else the one after the last one told. */
  folk.nextWonder = function (st, v, last) {
    var n;
    for (n = 0; n < v.wonders.length; n++) if (st.wonders.indexOf(folk.wonderId(v, n)) < 0) return n;
    return ((last == null ? -1 : last) + 1) % v.wonders.length;
  };

  /* What this person says about their craft. words: the wording for math level 1, with no degrees and no percent, where there is one. */
  folk.work = function (v, words) { return words && v.work1 ? v.work1 : v.work; };

  /* ---------- the way ----------
     Every isle is laid out alike. The five dens stand a fifth of the way round the ring path from each other, and the
     path in from the beach, or from the black road, meets the ring midway between the fifth den and the first. So den
     number k is 2k - 1 tenths of the way round, going left. On Meadow Isle that is said in fractions of the ring, on Cinder
     Isle in metres (the ring is 440 metres round, 44 to a tenth), in Lantern Wood in turns about Heart Hill,
     in Saffron Sands in percent of the way round, in Jade Jungle as a number of tenths that the child must find,
     in Frostfell as a decimal of the ring, in Longstrand as a mark on a number line that runs once round the ring,
     on Patchwork Downs in hurdles of fence, as many as go round a plot of a given size, and on Cairn Moor by the
     waymark cairns that stand at every tenth of the ring: the first has 1 stone and the ninth has 9. */
  var TENTHS = folk.TENTHS = ['', '1/10', '1/5', '3/10', '2/5', '1/2', '3/5', '7/10', '4/5', '9/10'];
  var PATH_IN = ['the beach path', 'the path from the black road', 'the path from the black road', 'the path from the black road', 'the path from the black road', 'the path from the black road', 'the path from the black road', 'the path from the black road', 'the path from the black road'];
  /* What a den is on each isle, for the things villagers say about them. */
  var DEN = [
    { one: 'bridge', left: 'bridge is still broken. ', watch: 'keep watch at a broken bridge. Mend a bridge', cannot: 'while the bridge has a hole in it.', done: 'The bridge is whole!', until: 'this bridge is mended' },
    { one: 'bridge', left: 'bridge is still broken. ', watch: 'keep watch at a broken bridge. Mend a bridge', cannot: 'while the bridge has a hole in it.', done: 'The bridge is whole!', until: 'this bridge is mended' },
    { one: 'ring', left: 'ring is still dark. ', watch: 'tend a ring of lanterns that has gone dark. Light a ring', cannot: 'while its lanterns are dark.', done: 'Every lantern is alight!', until: 'these lanterns are lit' },
    { one: 'court', left: 'court still has a floor to lay. ', watch: 'keep watch at a tile court with a floor left unlaid. Lay the tiles of a court', cannot: 'while its floor is unfinished.', done: 'The court is whole, and its fountain runs!', until: 'this floor is laid' },
    { one: 'balance', left: 'balance still has pods to open. ', watch: 'keep watch at a balance whose pods are still shut. Open the pods of a balance', cannot: 'while its pods are shut.', done: 'The pods are open, and the balance is in flower!', until: 'these pods are open' },
    { one: 'bridge', left: 'bridge is still broken. ', watch: 'keep watch at a broken bridge. Mend a bridge', cannot: 'while the bridge has a hole in it.', done: 'The bridge is whole!', until: 'this bridge is mended' },
    { one: 'pier', left: 'pier is still dark. ', watch: 'keep watch at a pier whose lanterns are dark. Light the lanterns of a pier', cannot: 'while its lanterns are dark.', done: 'Every lantern on the pier is alight!', until: 'these lanterns are lit' },
    { one: 'field', left: 'field is still bare. ', watch: 'keep watch at a field that lies bare. Sow the plots of a field', cannot: 'while its plots are bare.', done: 'The field is in flower!', until: 'this field is sown' },
    { one: 'row', left: 'cairn row is unfinished. ', watch: 'keep watch at a row of cairns that is not finished. Finish a row', cannot: 'while its cairns are unfinished.', done: 'Every cairn has its capstone!', until: 'these cairns are finished' }
  ];
  folk.ROUND = 440;            // metres round the ring path, to the nearest ten: the dens stand 70 metres from the middle
  /* Where the villagers of an isle send the child next, as the saved game st stands.
       den    the next den, or the Elder's once four scales are won, or null when nothing is left to do here
       also   a den still unfinished when the Elder is next: four scales are enough to wake an Elder, so one den may be left
       awake  the Elder is awake already
       left, right  whether the way round to the den can be walked, or crosses a bridge that is still broken */
  folk.goal = function (isle, st) {
    var dens = H.densOn(isle, 'den'), open = dens.filter(function (d) { return !st.dens[d.id].medal; });
    var g = { den: null, also: null, awake: !!st.awake[isle], left: true, right: true };
    if (!g.awake && dens.length - open.length >= 4) { g.den = H.densOn(isle, 'elder')[0]; g.also = open[0] || null; }
    else g.den = open[0] || null;
    if (g.den && g.den.kind === 'den' && DEN[isle].one === 'bridge') open.forEach(function (d) {
      if (d.slot < g.den.slot) g.left = false;
      if (d.slot > g.den.slot) g.right = false;
    });
    return g;
  };
  /* The way to a goal, in words. words: say turns as parts of a full turn, not in degrees. */
  folk.way = function (isle, g, words) {
    var den = g.den;
    if (!den) return ['Every bridge on Meadow Isle is mended. The black roads lead on from the ring path: east to Cinder Isle, west to Lantern Wood.',
      'Every bridge on Cinder Isle is mended. Black roads lead west to Meadow Isle, and east from the far shore to Frostfell.',
      'Every ring in Lantern Wood is alight. Black roads lead east to Meadow Isle, and west from the far shore to Saffron Sands.',
      'Every court in Saffron Sands is whole. Black roads lead east to Lantern Wood, and west from the far shore to Jade Jungle.',
      'Every pod in Jade Jungle is open. Black roads lead east to Saffron Sands, and west from the far shore to Longstrand.',
      'Every bridge in Frostfell is mended. The black road leads back west to Cinder Isle.',
      'Every lantern in Longstrand is alight. Black roads lead east to Jade Jungle, and west from the far shore to Patchwork Downs.',
      'Every field on Patchwork Downs is in flower. Black roads lead east to Longstrand, and west from the far shore to Cairn Moor.',
      'Every cairn on Cairn Moor has its capstone. The black road leads back east to Patchwork Downs.'][isle];
    if (den.kind === 'elder') return ['The Elder sleeps on the spire in the middle of the lagoon. Follow the beach path straight on, up to the rim: the causeway begins there.',
      'The Forge Elder sleeps on the spire in the middle of the crater. Follow the path from the black road straight on, up to the rim: the causeway begins there.',
      'The Great Ring lies on the terrace of Heart Hill. Follow the path from the black road straight on, and up the hill.',
      'The Great Court lies on the terrace of the Sun Stair. Follow the path from the black road straight on, and up the hill.',
      'The Great Balance stands on the terrace of Canopy Hill. Follow the path from the black road straight on, and up the hill.',
      'The Elder of the Frost sleeps on the spire in the middle of the frozen lagoon. Follow the path from the black road straight on, up to the rim: the causeway begins there.',
      'The Great Pier stands on the terrace of the High Dune. Follow the path from the black road straight on, and up the dune.',
      'The Great Field lies on the terrace of Furrow Hill. Follow the path from the black road straight on, and up the hill.',
      'The Great Cairns stand on the terrace of Beacon Hill, beside the path. Follow the path from the black road straight on, and up the hill.'][isle] +
      (g.also ? ' One keeper is still waiting, at ' + g.also.name + '.' : '');
    var tenths = 2 * den.slot + 1, shortLeft = tenths <= 5, t = shortLeft ? tenths : 10 - tenths;
    var short = shortLeft ? 'left' : 'right', long = shortLeft ? 'right' : 'left';
    var shortOk = shortLeft ? g.left : g.right, longOk = shortLeft ? g.right : g.left;
    var lead = g.awake ? ['The Elder', 'The Forge Elder', 'The Elder of the Wood', 'The Elder of the Sands', 'The Elder of the Jungle', 'The Elder of the Frost', 'The Elder of the Tides', 'The Elder of the Fields', 'The Elder of the Stones'][isle] + ' is awake, but one ' + DEN[isle].left : '';
    var meet = 'Where ' + PATH_IN[isle] + ' crosses the ring path, go ', name = den.name;
    /* Half way round: the two ways are the same length, so take whichever can be walked. */
    var half = g.left && g.right ? 'either way' : (g.left ? 'left' : 'right'), shut = g.left && g.right ? '' : ' A bridge to the ' + (g.left ? 'right' : 'left') + ' is still broken.';
    if (!shortOk && !longOk) return lead + 'Bridges are broken both ways round to ' + name + '. Mend the nearest one first.';
    if (isle === 0) {
      if (t === 5) return lead + meet + half + ': ' + name + ' is half way round, 1/2 of the ring to the left and 1/2 to the right.' + shut;
      if (shortOk) return lead + meet + short + ': ' + name + ' is ' + TENTHS[t] + ' of the way round. The other way round is ' + TENTHS[10 - t] + ', and together they make one whole ring.';
      return lead + name + ' is only ' + TENTHS[t] + ' of the way round the ring path to the ' + short + ', but a bridge that way is still broken. ' + meet + long + ' instead: ' + TENTHS[10 - t] + ' of the way round.';
    }
    if (isle === 1) {
      if (t === 5) return lead + meet + half + ': ' + name + ' is 5 stretches of 44 metres away, and 5 times 44 is 220 metres, half the ring.' + shut;
      if (shortOk) return lead + meet + short + ': ' + name + ' is ' + t + (t === 1 ? ' stretch' : ' stretches') + ' of 44 metres away, and ' + t + ' times 44 is ' + t * 44 + ' metres. The whole ring is ' + folk.ROUND + ' metres round.';
      return lead + name + ' is only ' + t + (t === 1 ? ' stretch' : ' stretches') + ' of 44 metres to the ' + short + ', but a bridge that way is still broken. ' + meet + long + ' instead: ' + (10 - t) + ' times 44 is ' + (10 - t) * 44 + ' metres.';
    }
    if (isle === 4) {            // the distance is a number to be found: n and the other way round make ten tenths
      if (words) return lead + meet + (t === 5 ? 'either way: ' + name + ' is half way round the ring path.' : short + ': ' + name + ' is ' + TENTHS[t] + ' of the way round. The other way round is ' + TENTHS[10 - t] + '.');
      return lead + meet + (t === 5 ? 'either way: ' + name + ' is n tenths of the way round, where n + n = 10.'
        : short + ': ' + name + ' is n tenths of the way round, where n + ' + (10 - t) + ' = 10. The other way round is ' + (10 - t) + ' tenths.');
    }
    if (isle === 3) {
      if (words) return lead + meet + (t === 5 ? 'either way: ' + name + ' is half way round the ring path.' : short + ': ' + name + ' is ' + TENTHS[t] + ' of the way round. The other way round is ' + TENTHS[10 - t] + '.');
      return lead + meet + (t === 5 ? 'either way: ' + name + ' is 50 percent of the way round, which is one half.'
        : short + ': ' + name + ' is ' + t * 10 + ' percent of the way round. The other way round is ' + (10 - t) * 10 + ' percent: together they make 100.');
    }
    if (isle === 6) {            // the ring path as a pier of 100 marks that begins and ends at the crossing: left counts on from 0, right counts back from 100
      var mark = tenths * 10, pier = 'Count the ring as a pier of 100 marks from there: ';
      if (t === 5) return lead + meet + 'either way. ' + pier + name + ' stands at 50, which is 50 on from 0 or 50 back from 100.';
      return lead + meet + short + '. ' + pier + name + ' stands at ' + mark + ', ' + (shortLeft ? mark + ' on from 0' : (100 - mark) + ' back from 100') +
        '. The other way is ' + (shortLeft ? (100 - mark) + ' back' : mark + ' on') + '.';
    }
    if (isle === 7) {            // the ring path counted in hurdles of fence, 100 all the way round: a stretch of it is as long as the fence round some plot
      var hurdles = t * 10, plot = folk.FENCES[hurdles];
      return lead + meet + (t === 5 ? 'either way. ' : short + '. ') + 'The ring path is 100 hurdles round. ' + name + ' is ' + hurdles + ' hurdles along: the fence round a plot ' + plot[0] + ' by ' + plot[1] + '.' +
        (t === 5 ? '' : ' The other way is ' + (100 - hurdles) + '.');
    }
    if (isle === 8) {            // a waymark cairn at every tenth of the ring: going left they count up from 1 stone, going right they count down from 9
      var stones = tenths === 1 ? '1 stone' : tenths + ' stones';
      if (t === 5) return lead + meet + 'either way. Waymark cairns count the tenths, from 1 stone to 9. ' + name + ' is by the cairn of ' + stones + ': the middle one.';
      return lead + meet + short + '. Waymark cairns count the tenths as you go: ' + (shortLeft ? '1 stone, then 2, then 3. ' : '9 stones, then 8, then 7. ') + name + ' is by the cairn of ' + stones + '.';
    }
    if (isle === 5) {            // a decimal of the ring: the two ways round make 1
      if (t === 5) return lead + meet + half + ': ' + name + ' is 0.5 of the way round, which is one half: 0.5 of the ring to the left and 0.5 to the right.' + shut;
      if (shortOk) return lead + meet + short + ': ' + name + ' is 0.' + t + ' of the way round, or ' + t + (t === 1 ? ' tenth' : ' tenths') + '. The other way round is 0.' + (10 - t) + ' of the ring: together they make 1.';
      return lead + name + ' is only 0.' + t + ' of the way round the ring path to the ' + short + ', but a bridge that way is still broken. ' + meet + long + ' instead: 0.' + (10 - t) + ' of the way round.';
    }
    if (words) return lead + meet + (t === 5 ? 'either way: ' + name + ' is 1/2 of a full turn round Heart Hill.' : short + ': ' + name + ' is ' + TENTHS[t] + ' of a full turn round Heart Hill. Each ring is 1/5 of a full turn from the next.');
    return lead + meet + (t === 5 ? 'either way: ' + name + ' is 180 degrees round Heart Hill, a half turn.' : short + ': ' + name + ' is ' + t * 36 + ' degrees round Heart Hill. The five rings stand 72 degrees apart: 360 shared by 5.');
  };

  /* What someone says when the child first speaks to them.
     at: 'den' (keeping watch), 'done' (their den is finished, but they have not gone home yet), 'home', or 'keeper'.
     home: how many of the five neighbours are home. */
  folk.greet = function (v, at, den, home) {
    var village = VILLAGES[v.isle].name, D = DEN[v.isle];
    if (at === 'keeper') {
      var count = home === 5 ? 'All five of our neighbours are home.' : (home === 0 ? 'None of them is home yet.' : (home === 1 ? 'One of the five is home.' : home + ' of the five are home.'));
      return 'Welcome to ' + village + '! I am ' + v.name + ', ' + v.craft + '. Our neighbours each ' + D.watch + ', and its keeper comes home. ' + count;
    }
    if (at === 'den') return 'I am ' + v.name + ', ' + v.craft + ' of ' + village + ', and I ' + (D.one === 'ring' ? 'tend ' : 'keep watch at ') + den.name + '. I cannot go home ' + D.cannot;
    if (at === 'done') return D.done + ' My watch is over, and I am off home to ' + village + '. Come and find me there.';
    return 'Home at last, and it is thanks to you two. ' + village + ' is glad of every lamp that is lit.';
  };
  /* The way home, said by someone who is still keeping watch at a den. */
  folk.wayHome = function (v) {
    return VILLAGES[v.isle].name + ' lies beside ' + PATH_IN[v.isle] + ': a lane of paving stones leads off it to the green. But my place is here until ' +
      DEN[v.isle].until + '. Go to the stone with the blue light to begin.';
  };
  /* What is said when the child asks the way: a keeper still at their den speaks of home, everyone else of the next den. */
  folk.wayFrom = function (v, at, st) {
    return at === 'den' ? folk.wayHome(v) : folk.way(v.isle, folk.goal(v.isle, st), v.isle >= 2 && st.level === 0);
  };

  if (!THREE) return;      // everything below draws in the world

  var W = H.W, clamp = H.clamp, flat = H.flatMat;
  var $ = function (id) { return document.getElementById(id); };
  var people = [], villages = [], talking = null, beatT = 0, beat = 0, vaneT = 0, vaneStep = 0, smokeT = 0, cullT = 0, lift = 0, swayT = 0;
  var REACH = 2.6;             // how near the child must stand to talk to someone

  function mesh(geo, mat, x, y, z, parent) { var m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  function box(w, h, d, mat, x, y, z, parent) { var m = mesh(H.BOX, mat, x, y, z, parent); m.scale.set(w, h, d); return m; }
  function glowMat(hex) { return new THREE.MeshBasicMaterial({ color: hex }); }
  /* Many flat pieces of different colours, drawn as one shape. parts: [[geometry, colour], ...]. */
  function inlay(parts, y, parent) {
    var pos = [], nor = [], col = [], c = new THREE.Color(), geo = new THREE.BufferGeometry();
    parts.forEach(function (part) {
      var g = part[0].index ? part[0].toNonIndexed() : part[0], p = g.attributes.position.array, n = g.attributes.normal.array, i;
      c.setHex(part[1]);
      for (i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); }
    });
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), 0, y, 0, parent);
  }

  /* ---------- a villager: a robe, a head, a hat that says who they are, and an arm that waves ---------- */
  function person(look) {
    var g = new THREE.Group(), robe = flat(look[0]), skin = flat(look[3]), hatMat = flat(look[2]), dark = glowMat(0x23232b);
    mesh(new THREE.CylinderGeometry(0.25, 0.4, 0.95, 10), robe, 0, 0.475, 0, g);
    mesh(new THREE.SphereGeometry(0.2, 10, 8), skin, 0, 1.14, 0, g);
    mesh(new THREE.SphereGeometry(0.045, 6, 5), skin, 0, 1.11, 0.2, g);
    [-1, 1].forEach(function (s) { mesh(new THREE.SphereGeometry(0.028, 6, 5), dark, s * 0.075, 1.18, 0.178, g); });
    if (look[1] === 'puff') { mesh(new THREE.SphereGeometry(0.2, 10, 8), hatMat, 0, 1.38, 0, g).scale.set(1.15, 0.8, 1.15); mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 12), hatMat, 0, 1.28, 0, g); }
    else if (look[1] === 'straw') mesh(new THREE.ConeGeometry(0.42, 0.28, 14), hatMat, 0, 1.44, 0, g);
    else if (look[1] === 'cap') { mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.14, 12), hatMat, 0, 1.33, 0, g); box(0.24, 0.03, 0.16, hatMat, 0, 1.28, 0.2, g); }
    else if (look[1] === 'hood') mesh(new THREE.SphereGeometry(0.235, 10, 8), hatMat, 0, 1.17, -0.04, g);
    else if (look[1] === 'wrap') {             // a head cloth wound round and round, with its end hanging behind
      mesh(new THREE.SphereGeometry(0.235, 10, 7), hatMat, 0, 1.3, -0.01, g).scale.set(1.12, 0.62, 1.12);
      box(0.1, 0.3, 0.05, hatMat, 0.1, 1.12, -0.22, g).rotation.x = 0.25;
    }
    else if (look[1] === 'leaf') {             // one great leaf, worn as a hat
      mesh(new THREE.SphereGeometry(0.34, 10, 6), hatMat, 0, 1.33, 0, g).scale.set(1.25, 0.2, 0.85);
      box(0.03, 0.03, 0.2, flat(0x2f7a45), 0, 1.36, -0.34, g);
    }
    else if (look[1] === 'band') {
      mesh(new THREE.TorusGeometry(0.195, 0.035, 6, 14), hatMat, 0, 1.24, 0, g).rotation.x = Math.PI / 2;
      mesh(new THREE.SphereGeometry(0.205, 10, 6, 0, H.TAU, 0, Math.PI * 0.42), flat(0x4a3a2c), 0, 1.15, 0, g);
    } else { mesh(new THREE.ConeGeometry(0.24, 0.5, 10), hatMat, 0, 1.52, 0, g); mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 14), hatMat, 0, 1.28, 0, g); }
    box(0.09, 0.5, 0.09, robe, -0.33, 0.78, 0.04, g).rotation.z = -0.15;
    var arm = new THREE.Group();
    arm.position.set(0.33, 1.0, 0.04); g.add(arm);
    box(0.09, 0.5, 0.09, robe, 0, -0.25, 0, arm);
    mesh(new THREE.SphereGeometry(0.055, 6, 5), skin, 0, -0.52, 0, arm);
    var shade = new THREE.Mesh(H.blobGeo, H.blobMat);
    shade.position.y = 0.06; shade.scale.set(0.55, 1, 0.55); shade.renderOrder = 1; g.add(shade);
    if (look[1] === 'tall') {      // a keeper carries a staff with a light on it
      box(0.06, 1.7, 0.06, flat(0x6a4630), -0.42, 0.85, 0.12, g);
      mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat(0xffe0a0), -0.42, 1.78, 0.12, g).add(H.halo(0xffb860, 2.6, 0.5));
    }
    /* Someone is drawn as a few shapes, not a dozen: the arm that waves, and everything else. */
    arm.userData.live = true;
    H.mergeStatic(arm);
    H.mergeStatic(g);
    return { group: g, arm: arm };
  }

  /* ---------- a house, in each isle's own manner, with a window and a lamp that come on when someone is home ---------- */
  var LAMP = [0xffb860, 0xff9a5a, 0xc8ff9a, 0xffc878, 0xa8ffd0, 0xbfeaff, 0xffd98a, 0xffe08a, 0xffc890];
  var HUT = [0x3f8f96, 0xd9523a, 0xe0b04a, 0x4f7fe0, 0xd97fa0, 0x5a9450];      // the paint on the huts of Tidemark: no two next to each other are alike
  function house(isle, x, z, faceX, faceZ) {
    var y = W.groundAt(x, z), g = new THREE.Group(), win = glowMat(0x2a2f3a), lampMat = glowMat(0x3a3f48), top;
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(faceX - x, faceZ - z);                // its own +z is the door side
    H.scene.add(g);
    if (isle === 0) {            // a round hut under thatch
      mesh(new THREE.CylinderGeometry(1.75, 1.9, 4.6, 14), flat(0xe6d8ba), 0, -0.4, 0, g);
      mesh(new THREE.ConeGeometry(2.5, 1.9, 14), flat(0xd0aa52), 0, 2.85, 0, g);
      box(0.8, 1.35, 0.12, flat(0x7a4f2e, { map: H.woodTex }), 0, 0.68, 1.78, g);
      mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 10), win, 1.05, 1.25, 1.42, g).rotation.set(Math.PI / 2, 0, -0.63);
      top = 3.9;
    } else if (isle === 1) {     // a house of basalt blocks under a copper roof
      var tex = H.stoneTex.clone(); tex.needsUpdate = true; tex.repeat.set(2, 2);
      box(3.3, 4.8, 2.9, flat(0x6b6470, { map: tex }), 0, -0.3, 0, g);
      var roof = mesh(new THREE.ConeGeometry(2.75, 1.15, 4), flat(0xb5623f), 0, 2.68, 0, g); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.9);
      box(0.8, 1.35, 0.12, flat(0x3a3440), 0, 0.68, 1.47, g);
      box(0.55, 0.5, 0.1, win, 1.0, 1.3, 1.47, g);
      top = 3.5;
    } else if (isle === 3) {     // a house of sun-baked clay with a flat roof and a low wall round it
      box(3.4, 4.6, 3.0, flat(0xd9a877), 0, -0.4, 0, g);
      box(3.7, 0.34, 3.3, flat(0xc98f62), 0, 1.98, 0, g);
      [[-1.55, 0], [1.55, 0], [0, -1.35], [0, 1.35]].forEach(function (d) { box(d[0] ? 0.3 : 3.4, 0.36, d[0] ? 3.0 : 0.3, flat(0xd9a877), d[0], 2.3, d[1], g); });
      box(0.8, 1.35, 0.12, flat(0x3f6f8a, { map: H.woodTex }), 0, 0.68, 1.52, g);
      box(0.5, 0.5, 0.1, win, 1.0, 1.3, 1.52, g);
      box(1.5, 0.06, 0.9, flat(0xc8452e), 0, 1.52, 1.95, g).rotation.x = 0.28;        // a little awning over the door
      top = 3.1;
    } else if (isle === 4) {     // a hut of woven walls on stilts, under a roof of leaves, with a ramp up to its door
      [[-1.35, -1.1], [1.35, -1.1], [-1.35, 1.1], [1.35, 1.1]].forEach(function (d) { box(0.22, 3.4, 0.22, flat(0x6a4a30), d[0], -0.5, d[1], g); });
      box(3.4, 0.2, 2.9, flat(0x8a6a44, { map: H.woodTex }), 0, 1.1, 0, g);
      box(2.9, 1.7, 2.5, flat(0xc9a868), 0, 2.05, 0, g);
      var thatch = mesh(new THREE.ConeGeometry(2.7, 1.5, 4), flat(0x5f8a4a), 0, 3.65, 0, g); thatch.rotation.y = Math.PI / 4; thatch.scale.set(1, 1, 0.9);
      box(0.7, 1.2, 0.1, flat(0x4a3a2c, { map: H.woodTex }), 0, 1.8, 1.27, g);
      box(0.5, 0.45, 0.1, win, 0.95, 2.2, 1.27, g);
      box(0.8, 0.08, 1.95, flat(0x6a4a30, { map: H.woodTex }), 0, 0.58, 2.2, g).rotation.x = 0.6;
      top = 4.2;
    } else if (isle === 5) {     // a cabin of dark logs under a steep roof, with snow lying on it
      box(3.3, 4.6, 2.9, flat(0x6a4a34, { map: H.woodTex }), 0, -0.4, 0, g);
      var eave = mesh(new THREE.ConeGeometry(2.9, 1.9, 4), flat(0x5a3f2c), 0, 2.85, 0, g); eave.rotation.y = Math.PI / 4; eave.scale.set(1, 1, 0.9);
      var snow = mesh(new THREE.ConeGeometry(2.3, 1.35, 4), flat(0xf1f6f9), 0, 3.22, 0, g); snow.rotation.y = Math.PI / 4; snow.scale.set(1, 1, 0.9);
      box(0.8, 1.35, 0.12, flat(0x3f5f8a, { map: H.woodTex }), 0, 0.68, 1.47, g);
      box(0.55, 0.5, 0.1, win, 1.0, 1.3, 1.47, g);
      top = 3.9;
    } else if (isle === 6) {     // a hut of white boards with a band of paint round its foot, a painted door and a tarred roof
      var paint = HUT[Math.abs(Math.round(x * 0.35 + z * 0.61)) % HUT.length];
      box(3.2, 4.6, 2.8, flat(0xf0e8d6, { map: H.woodTex }), 0, -0.4, 0, g);
      box(3.28, 0.8, 2.88, flat(paint), 0, 0.3, 0, g);
      var tar = mesh(new THREE.ConeGeometry(2.75, 1.45, 4), flat(0x4a4650), 0, 2.62, 0, g); tar.rotation.y = Math.PI / 4; tar.scale.set(1, 1, 0.92);
      box(0.8, 1.35, 0.12, flat(paint, { map: H.woodTex }), 0, 0.68, 1.42, g);
      box(0.55, 0.5, 0.1, win, 1.0, 1.3, 1.42, g);
      top = 3.5;
    } else if (isle === 7) {     // a cottage of white daub and dark timber, under a deep roof of thatch
      box(3.2, 4.4, 2.8, flat(0xf2ecdc), 0, -0.5, 0, g);
      [-1.56, 1.56].forEach(function (bx) { box(0.14, 2.2, 2.88, flat(0x5a4432), bx, 0.62, 0, g); });
      box(3.27, 0.16, 2.88, flat(0x5a4432), 0, 1.66, 0, g);
      var thatch = mesh(new THREE.ConeGeometry(3.05, 2.1, 4), flat(0xd2b25e), 0, 2.72, 0, g); thatch.rotation.y = Math.PI / 4; thatch.scale.set(1, 1, 0.92);
      var ridge = mesh(new THREE.ConeGeometry(1.6, 1.25, 4), flat(0xbf9c48), 0, 3.34, 0, g); ridge.rotation.y = Math.PI / 4; ridge.scale.set(1, 1, 0.92);
      box(0.8, 1.35, 0.12, flat(0x4f7a4a, { map: H.woodTex }), 0, 0.68, 1.42, g);
      box(0.55, 0.5, 0.1, win, 1.0, 1.3, 1.42, g);
      top = 3.8;
    } else if (isle === 8) {     // a low house of grey moor stone under a roof of turf, with peats stacked to dry beside the door
      var granite = H.stoneTex.clone(); granite.needsUpdate = true; granite.repeat.set(2, 2);
      box(3.4, 4.1, 3.0, flat(0x9a9ca6, { map: granite }), 0, -0.6, 0, g);
      var turf = mesh(new THREE.ConeGeometry(3.05, 1.55, 4), flat(0x6f8a4e), 0, 2.2, 0, g); turf.rotation.y = Math.PI / 4; turf.scale.set(1, 1, 0.92);
      var crest = mesh(new THREE.ConeGeometry(1.5, 0.8, 4), flat(0x86a05c), 0, 2.78, 0, g); crest.rotation.y = Math.PI / 4; crest.scale.set(1, 1, 0.92);
      box(0.8, 1.3, 0.12, flat(0x5a4636, { map: H.woodTex }), 0, 0.65, 1.52, g);
      box(0.55, 0.45, 0.1, win, 1.0, 1.02, 1.52, g);
      [[0, 0], [0.32, 0], [0.64, 0], [0.16, 1], [0.48, 1], [0.32, 2]].forEach(function (d) { box(0.3, 0.2, 0.5, flat(d[1] % 2 ? 0x4a3a30 : 0x3f3129), -1.55 + d[0], 0.1 + d[1] * 0.2, 1.8, g); });
      top = 3.1;
    } else {                     // a hollow stump under a toadstool cap
      mesh(new THREE.CylinderGeometry(1.45, 1.75, 4.9, 12), flat(0x6a5238), 0, -0.25, 0, g);
      mesh(new THREE.SphereGeometry(2.45, 14, 8, 0, H.TAU, 0, Math.PI * 0.5), flat(0xb5563c), 0, 2.1, 0, g).scale.y = 0.62;
      [[0.9, 1.2, 0.6], [-1.0, 1.05, 0.9], [0.1, 1.42, -0.9], [-0.4, 1.3, 1.3], [1.4, 0.85, -0.6]].forEach(function (d) { mesh(new THREE.SphereGeometry(0.2, 7, 5), flat(0xf4ead2), d[0], 2.1 + d[1], d[2], g).scale.y = 0.4; });
      box(0.75, 1.3, 0.12, flat(0x4a3a2c, { map: H.woodTex }), 0, 0.65, 1.5, g);
      mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 10), win, 0.95, 1.3, 1.17, g).rotation.set(Math.PI / 2, 0, -0.68);
      top = 4.1;
    }
    box(0.32, 1.0, 0.32, flat(isle === 1 ? 0x3a3440 : 0x8a7a6a), 0.6, top - 0.5, -0.5, g);       // the chimney
    /* A lamp on a post beside the door. */
    box(0.12, 1.7, 0.12, flat(isle === 1 ? 0x3a3440 : 0x6a4630), 1.9, 0.85, 2.1, g);
    var lamp = box(0.26, 0.3, 0.26, lampMat, 1.9, 1.84, 2.1, g), halo = H.halo(LAMP[isle], 8, 0, true);
    halo.position.copy(lamp.position); g.add(halo);
    g.updateMatrixWorld(true);
    var lp = g.localToWorld(new THREE.Vector3(1.9, 1.9, 2.1)), src = { x: lp.x, y: lp.y, z: lp.z, color: LAMP[isle], power: 0, reach: 9 };
    H.glowSources.push(src);
    H.mergeStatic(g);                              // walls, roof, chimney and lamp post are drawn as one
    H.addCollider(x, z, 2.0, y + top);
    return {
      group: g, lit: false, smoke: g.localToWorld(new THREE.Vector3(0.6, top + 0.15, -0.5)),
      light: function (on) {
        this.lit = on;
        win.color.setHex(on ? 0xffd98a : 0x2a2f3a); lampMat.color.setHex(on ? 0xffe9b0 : 0x3a3f48);
        halo.material.opacity = on ? 0.45 : 0; src.power = on ? 0.8 : 0;
      }
    };
  }

  /* ---------- the landmarks ---------- */
  /* The Fold: one round green cut five ways. From the middle out, its rings are halves, thirds, quarters, sixths and twelfths,
     and every ring starts its cuts on the same line, so wherever cuts of two rings meet, two fractions are equal. */
  function buildFold(v) {
    var g = v.group, r0 = 0.9, w = 0.8, parts = [];
    mesh(new THREE.CylinderGeometry(5.05, 5.25, 0.5, 40), flat(0x8f8a84), 0, -0.25, 0, g);
    folk.FOLD.forEach(function (d, ring) {
      for (var k = 0; k < d; k++) {
        var geo = new THREE.RingGeometry(r0 + ring * w + 0.04, r0 + (ring + 1) * w - 0.04, Math.max(3, Math.round(40 / d)), 1, k * H.TAU / d + 0.012, H.TAU / d - 0.024);
        geo.rotateX(-Math.PI / 2);
        parts.push([geo, new THREE.Color(H.sizeColor(d)).offsetHSL(0, -0.08, k % 2 ? -0.07 : 0.02).getHex()]);
      }
    });
    inlay(parts, 0.03, g);
    mesh(new THREE.CylinderGeometry(0.82, 0.86, 0.1, 20), flat(0xe9dfc4), 0, 0.05, 0, g);
  }
  /* The Mere: a square pond frozen to its floor, cut by nine grooves each way into 10 strips of 10 squares. It can be
     walked on. One strip is tinted as a tenth of a floe is in the dens, and one square beside it as a hundredth. */
  function buildMere(v) {
    var g = v.group, n = folk.MERE.strips, m = folk.MERE.squares, side = 6.4, cw = side / n, ch = side / m, parts = [], i, j, geo;
    mesh(new THREE.CylinderGeometry(5.05, 5.25, 0.5, 40), flat(0x8f97a2), 0, -0.25, 0, g);
    box(side + 0.5, 0.12, side + 0.5, flat(0x5f6e80), 0, 0, 0, g);                    // the dark stone the ice is set in shows as the grooves
    for (i = 0; i < n; i++) for (j = 0; j < m; j++) {
      geo = new THREE.PlaneGeometry(cw - 0.06, ch - 0.06);
      geo.rotateX(-Math.PI / 2); geo.translate(-side / 2 + (i + 0.5) * cw, 0, -side / 2 + (j + 0.5) * ch);
      parts.push([geo, i === 2 ? H.iceColor(10) : (i === 4 && j === 6 ? H.iceColor(100) : (i % 2 ? 0xcfe6f2 : 0xe8f4fb))]);
    }
    inlay(parts, 0.075, g);
  }
  /* The Tide Staff: a tall pole standing in a round well, painted in twenty bands and read from the bottom like a pier
     stood on its end. Every fifth band is red, so that the marks can be counted. A golden ring on the pole goes up and
     down with the tide: from mark 4 at low water up 12 marks to 16 at high water, and 12 back down. */
  var BAND = 0.23, FOOT = 0.62;
  function buildStaff(v) {
    var g = v.group, T = folk.TIDE, i;
    mesh(new THREE.CylinderGeometry(5.05, 5.25, 0.5, 40), flat(0xd8cfb8), 0, -0.25, 0, g);
    mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.56, 20), flat(0xbdb39c), 0, 0.28, 0, g);
    mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.05, 20), glowMat(0x3f8fb0), 0, 0.57, 0, g);
    for (i = 0; i < T.marks; i++) {
      mesh(new THREE.CylinderGeometry(0.13, 0.13, BAND - 0.03, 10), flat((i + 1) % 5 === 0 ? 0xd9523a : (i % 2 ? 0xf4f0e4 : 0x3f7fd0)), 0, FOOT + (i + 0.5) * BAND, 0, g);
      mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 10), flat(0x2a3050), 0, FOOT + (i + 1) * BAND, 0, g);      // the mark at the top of each band
    }
    mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat(0xffe9a8), 0, FOOT + T.marks * BAND + 0.3, 0, g).add(H.halo(0xffd98a, 3, 0.45));
    v.ring = mesh(new THREE.TorusGeometry(0.3, 0.07, 6, 16), glowMat(0xffd24a), 0, FOOT + T.low * BAND, 0, g);
    v.ring.rotation.x = Math.PI / 2;
    v.ring.userData.live = true;                   // it rises and falls
    v.float = mesh(new THREE.SphereGeometry(0.22, 8, 6), flat(0xd9523a), 0.8, 0.62, 0.3, g);      // the float on the water that the ring is tied to
    v.float.userData.live = true;
    var p = g.localToWorld(new THREE.Vector3(0, 0, 0)); H.addCollider(p.x, p.z, 1.95, v.y + 1.2);
  }
  /* The Twin Pens: two sheep pens, each fenced with twelve hurdles, one pace long. The square pen is 3 paces by 3 and
     has a sheep on each of its 9 squares. The long pen is 5 paces by 1 and has room for only 5. The hurdles are
     woven in two colours by turns, and the squares paved in two, so that both can be counted. */
  function buildPens(v) {
    var g = v.group, P = folk.PENS, PACE = 0.8, wool = flat(0xf6f2e6), face = flat(0x3a3436), stake = flat(0x5a4432), n = 0;
    mesh(new THREE.CylinderGeometry(5.05, 5.25, 0.5, 40), flat(0x9cc478), 0, -0.25, 0, g);
    function pen(cx, cz, w, d) {
      var x0 = cx - w * PACE / 2, z0 = cz - d * PACE / 2, i, j;
      function hurdle(x, z, along) {
        box(along ? PACE - 0.06 : 0.07, 0.58, along ? 0.07 : PACE - 0.06, flat(n % 2 ? 0xb8925a : 0x8a6a40), x, 0.37, z, g);
        box(along ? PACE - 0.1 : 0.09, 0.07, along ? 0.09 : PACE - 0.1, flat(0x6a5038), x, 0.68, z, g);
        n++;
      }
      for (i = 0; i < w; i++) for (j = 0; j < d; j++) {
        box(PACE - 0.03, 0.05, PACE - 0.03, flat((i + j) % 2 ? 0xe9e2cc : 0xcfc6a8), x0 + (i + 0.5) * PACE, 0.03, z0 + (j + 0.5) * PACE, g);
        /* A sheep on every square: a round fleece and a dark face, each one turned a little differently. */
        var sx = x0 + (i + 0.5) * PACE, sz = z0 + (j + 0.5) * PACE, rot = (i * 2.3 + j * 1.7 + w) % 6.28;
        var body = mesh(new THREE.SphereGeometry(1, 8, 6), wool, sx, 0.36, sz, g); body.scale.set(0.2, 0.19, 0.29); body.rotation.y = rot;
        mesh(new THREE.SphereGeometry(0.085, 6, 5), face, sx + Math.sin(rot) * 0.3, 0.42, sz + Math.cos(rot) * 0.3, g);
      }
      for (i = 0; i < w; i++) { hurdle(x0 + (i + 0.5) * PACE, z0, true); hurdle(x0 + (i + 0.5) * PACE, z0 + d * PACE, true); }
      for (j = 0; j < d; j++) { hurdle(x0, z0 + (j + 0.5) * PACE, false); hurdle(x0 + w * PACE, z0 + (j + 0.5) * PACE, false); }
      for (i = 0; i <= w; i++) for (j = 0; j <= d; j++) if (i === 0 || i === w || j === 0 || j === d) box(0.09, 0.8, 0.09, stake, x0 + i * PACE, 0.4, z0 + j * PACE, g);
    }
    pen(-2.2, 0, P.square[0], P.square[1]);
    pen(1.7, 0, P.long[1], P.long[0]);             // the long pen runs away from the lane, five squares in a row
    [[-2.2, 0, 1.75], [1.7, -1.25, 0.72], [1.7, 0, 0.72], [1.7, 1.25, 0.72]].forEach(function (c) {
      var p = g.localToWorld(new THREE.Vector3(c[0], 0, c[1])); H.addCollider(p.x, p.z, c[2], v.y + 1.0);
    });
  }
  /* The Rain Cairns: five cairns in a row on a floor of flagstones, one for each of the last five weeks, with a flat
     stone for every day that it rained: 3, 5, 2, 6 and 4. A post beside them is banded seven times, as tall as the cairn
     of a week when it rained every day. */
  function buildRain(v) {
    var g = v.group, R = folk.RAIN, APART = 1.45, THICK = 0.17, tones = [0xb6b8be, 0x7b7e89, 0xc0c2c7, 0x858893], k;      // pale and dark by turns, so that the stones can be counted
    mesh(new THREE.CylinderGeometry(5.05, 5.25, 0.5, 40), flat(0x8a9a78), 0, -0.25, 0, g);
    box(8.4, 0.12, 1.9, flat(0x6c6f7a), -0.3, 0.06, 0, g);
    R.h.forEach(function (n, i) {
      var x = (i - (R.h.length - 1) / 2) * APART;
      mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.1, 6), flat(0x6f727c), x, 0.17, 0, g);
      for (k = 0; k < n; k++) mesh(new THREE.CylinderGeometry(0.36, 0.39, THICK - 0.02, 6), flat(k % 2 ? tones[1 + 2 * (i % 2)] : tones[2 * (i % 2)]), x + ((k * 7 + i) % 3 - 1) * 0.02, 0.22 + (k + 0.5) * THICK, 0, g).rotation.y = (k * 1.3 + i) % 6.28;
      box(0.6, 0.3, 0.06, flat(0x4a4f5c), x, 0.3, 0.78, g).rotation.x = -0.5;      // a slate plaque for the week
    });
    for (k = 0; k < R.days; k++) mesh(new THREE.CylinderGeometry(0.09, 0.09, THICK - 0.02, 8), flat(k % 2 ? 0xf4f0e4 : 0x4f7fc8), -4.0, 0.22 + (k + 0.5) * THICK, 0, g);
    mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat(0xbfe6ff), -4.0, 0.22 + R.days * THICK + 0.16, 0, g);
    [-2.9, -1.45, 0, 1.45, 2.9].forEach(function (x) { var p = g.localToWorld(new THREE.Vector3(x, 0, 0)); H.addCollider(p.x, p.z, 0.8, v.y + 1.5); });
  }
  /* The Twin Bells: a high bell that rings on every 3rd beat and a low bell on every 4th, and a ring of twelve stones
     that light in turn, one for each beat. Stones in the 3 times table carry a copper stud, those in the 4 times table a dark one. */
  function buildBells(v) {
    var g = v.group, stone = flat(0x5b545e), copper = flat(0xd08a4a), bronze = flat(0x6a5a3a), i;
    [-1.7, 1.7].forEach(function (x) { box(0.34, 3.4, 0.34, stone, x, 1.7, 0, g); });
    box(4.1, 0.3, 0.42, stone, 0, 3.5, 0, g);
    v.bells = [[-0.75, 0.3, copper], [0.75, 0.42, bronze]].map(function (b) {
      var pivot = new THREE.Group();
      pivot.userData.live = true;                  // it swings
      pivot.position.set(b[0], 3.35, 0); g.add(pivot);
      box(0.05, 0.5, 0.05, stone, 0, -0.25, 0, pivot);
      mesh(new THREE.CylinderGeometry(b[1] * 0.42, b[1], b[1] * 1.5, 12), b[2], 0, -0.5 - b[1] * 0.75, 0, pivot);
      return { pivot: pivot, swing: 0 };
    });
    v.stones = [];
    for (i = 1; i <= folk.BEATS; i++) {
      var a = i / folk.BEATS * H.TAU, x = Math.sin(a) * 3.9, z = -Math.cos(a) * 3.9, mat = new THREE.MeshLambertMaterial({ color: 0x8a8288, emissive: 0x000000 });
      mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.14, 10), mat, x, 0.05, z, g).userData.live = true;       // it lights up on its beat
      if (i % folk.BELLS[0] === 0) mesh(new THREE.SphereGeometry(0.09, 7, 5), copper, x - 0.13, 0.15, z, g);
      if (i % folk.BELLS[1] === 0) mesh(new THREE.SphereGeometry(0.11, 7, 5), bronze, x + 0.13, 0.16, z, g);
      v.stones.push(mat);
    }
    [-1.7, 1.7].forEach(function (x) { var p = g.localToWorld(new THREE.Vector3(x, 0, 0)); H.addCollider(p.x, p.z, 0.36, v.y + 3.6); });
  }
  /* The Wind Rose: eight points on the ground, a half quarter turn apart, and a vane overhead that turns one point at a time. */
  function buildRose(v) {
    var g = v.group, pale = flat(0xd9d2b8), dark = flat(0x3f6f66), parts = [], k;
    mesh(new THREE.CylinderGeometry(5.05, 5.25, 0.5, 40), flat(0x7f8a78), 0, -0.25, 0, g);
    for (k = 0; k < folk.ROSE; k++) {
      var len = k % 2 ? 3.0 : 4.7, s = new THREE.Shape();
      s.moveTo(0, len); s.lineTo(0.62, 0.62); s.lineTo(0, 0); s.lineTo(-0.62, 0.62); s.closePath();       // a point that reaches along +y until it is laid flat
      var geo = new THREE.ShapeGeometry(s); geo.rotateX(-Math.PI / 2); geo.rotateY(-k * H.TAU / folk.ROSE);
      geo.translate(0, k % 2 ? 0 : 0.015, 0);                         // the four long points lie just over the four short ones
      parts.push([geo, k % 2 ? 0x3f6f66 : 0xd9d2b8]);
    }
    inlay(parts, 0.03, g);
    box(0.16, 3.6, 0.16, flat(0x4a3a2c), 0, 1.8, 0, g);
    v.vane = new THREE.Group();
    v.vane.userData.live = true;                   // it turns
    v.vane.position.y = 3.7; g.add(v.vane);
    box(0.09, 0.09, 1.7, pale, 0, 0, -0.1, v.vane);
    mesh(new THREE.ConeGeometry(0.2, 0.5, 4), flat(0xffd24a), 0, 0, -1.15, v.vane).rotation.x = -Math.PI / 2;
    box(0.04, 0.4, 0.5, dark, 0, 0, 0.75, v.vane);
    mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat(0xd8ffb0), 0, 3.95, 0, g).add(H.halo(0xc8ff9a, 3, 0.45));
    /* North is the way the map in the corner has at its top. A golden stud marks the point that reaches that way. */
    var north = g.worldToLocal(new THREE.Vector3(v.x, v.y, v.z - 4.25));
    mesh(new THREE.SphereGeometry(0.2, 10, 6), glowMat(0xffd24a), north.x, 0.09, north.z, g).scale.y = 0.5;
    v.north = north;
    var p = g.localToWorld(new THREE.Vector3(0, 0, 0)); H.addCollider(p.x, p.z, 0.3, v.y + 3.8);
  }

  /* The Shadow Posts: three posts, 1, 2 and 3 paces tall, and the shadow of each laid out on the floor with a mark at every pace.
     Every shadow is twice as long as its post. They fall the way real ones would, away from the low sun. */
  function buildPosts(v) {
    var g = v.group, wood = flat(0x8a6a48), ring = flat(0xf2b233), dark = new THREE.MeshBasicMaterial({ color: 0x3a2f3a, transparent: true, opacity: 0.55, depthWrite: false }), tick = flat(0xfff0cf);
    mesh(new THREE.CylinderGeometry(5.05, 5.25, 0.5, 40), flat(0xe0cba4), 0, -0.25, 0, g);
    /* The sun stands in the same place for every isle (see worldUpdate). Its light falls along this line on the ground. */
    var away = g.worldToLocal(new THREE.Vector3(v.x - 98, v.y, v.z - 49)), len = Math.hypot(away.x, away.z), ax = away.x / len, az = away.z / len, sx = -az, sz = ax;
    v.posts = folk.POSTS.map(function (h, i) {
      var off = (i - 1) * 2.1, px = -ax * 3.1 + sx * off, pz = -az * 3.1 + sz * off, shadow = h * folk.SHADOW, k, m;
      box(0.26, h, 0.26, wood, px, h / 2, pz, g);
      for (k = 1; k <= h; k++) box(0.34, 0.07, 0.34, ring, px, k - 0.035, pz, g);            // a golden band at every pace of height
      m = box(0.3, 0.02, shadow, dark, px + ax * shadow / 2, 0.035, pz + az * shadow / 2, g);
      m.rotation.y = Math.atan2(ax, az); m.renderOrder = 2;
      for (k = 1; k <= shadow; k++) { m = box(0.5, 0.03, 0.07, tick, px + ax * k, 0.045, pz + az * k, g); m.rotation.y = Math.atan2(ax, az); }      // and a pale mark at every pace of shadow
      var w = g.localToWorld(new THREE.Vector3(px, 0, pz)); H.addCollider(w.x, w.z, 0.3, v.y + h);
      return { h: h, shadow: shadow };
    });
    /* A well beside the floor: there is water under the hollow. */
    var wp = onGreen(v.isle, 169, 6.5), wl = g.worldToLocal(new THREE.Vector3(wp.x, v.y, wp.z)), wx = wl.x, wz = wl.z, stone = flat(0xc9a887);      // between two of the houses, clear of where anyone stands
    mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.8, 12), stone, wx, 0.36, wz, g);
    mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.06, 12), new THREE.MeshBasicMaterial({ color: 0x3f8fb0 }), wx, 0.62, wz, g);
    [-0.85, 0.85].forEach(function (d) { box(0.12, 1.7, 0.12, wood, wx + d, 1.2, wz, g); });
    box(1.95, 0.12, 0.12, wood, wx, 2.05, wz, g);
    box(0.05, 0.7, 0.05, flat(0x4a3a2c), wx, 1.68, wz, g);
    mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.24, 8), flat(0x7a5c3e), wx, 1.25, wz, g);
    var ww = g.localToWorld(new THREE.Vector3(wx, 0, wz)); H.addCollider(ww.x, ww.z, 1.15, v.y + 1.2);
  }

  /* The Bough Balance: a great bough hung by its middle from a frame, so that it can tip. Three baskets hang from one end and twelve
     gourds from the other, and it hangs level: so each basket weighs as much as four gourds, whatever is in it. */
  function buildBough(v) {
    var g = v.group, wood = flat(0x6a4a30), rope = flat(0xc9b078), weave = flat(0xc9a868), gourd = flat(0xe08a3a), dark = flat(0x8a6a40), i, k, n = folk.BOUGH.gourds / 3;
    mesh(new THREE.CylinderGeometry(5.05, 5.25, 0.5, 40), flat(0x9aa58c), 0, -0.25, 0, g);
    [-1.25, 1.25].forEach(function (z) { box(0.32, 4.9, 0.32, wood, 0, 2.45, z, g); });
    box(0.36, 0.3, 3.1, wood, 0, 4.95, 0, g);
    box(0.06, 1.4, 0.06, rope, 0, 4.15, 0, g);                      // the rope it hangs by, tied at its middle
    v.bough = new THREE.Group();
    v.bough.userData.live = true;                  // it stirs
    v.bough.position.set(0, 3.45, 0); g.add(v.bough);
    mesh(new THREE.CylinderGeometry(0.15, 0.2, 6.6, 8), wood, 0, 0, 0, v.bough).rotation.z = Math.PI / 2;
    [-3.0, 3.0].forEach(function (x) { box(0.1, 0.1, 1.9, wood, x, -0.12, 0, v.bough); });
    for (i = 0; i < folk.BOUGH.baskets; i++) {                      // the baskets, each on a rope of its own
      box(0.04, 1.1, 0.04, rope, -3.0, -0.7, (i - 1) * 0.72, v.bough);
      mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.5, 10), weave, -3.0, -1.5, (i - 1) * 0.72, v.bough);
      mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 10), dark, -3.0, -1.24, (i - 1) * 0.72, v.bough);
    }
    for (i = 0; i < 3; i++) {                                       // the gourds, on three strings
      box(0.03, 0.5 + n * 0.36, 0.03, rope, 3.0, -0.25 - n * 0.18, (i - 1) * 0.6, v.bough);
      for (k = 0; k < n; k++) mesh(new THREE.SphereGeometry(0.16, 8, 6), gourd, 3.0, -0.62 - k * 0.36, (i - 1) * 0.6, v.bough).scale.y = 1.2;
    }
    mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat(0xc8ffdc), 0, 5.3, 0, g).add(H.halo(0xa8ffd0, 3, 0.45));
    H.mergeStatic(v.bough);                        // the bough and all that hangs from it are drawn as one
    [-1.25, 1.25].forEach(function (z) { var p = g.localToWorld(new THREE.Vector3(0, 0, z)); H.addCollider(p.x, p.z, 0.36, v.y + 5); });
  }

  /* A place on a green, in the isle's own frame: so many metres from its middle, at an angle. 0 degrees is the lane's side. */
  function onGreen(isle, deg, r) {
    var a = deg * Math.PI / 180;
    return W.toWorld(isle, W.GREEN.x + Math.cos(a) * r, W.GREEN.z + Math.sin(a) * r);
  }
  var HOUSE_DEG = [52, 102, 152, 208, 258, 308], HOUSE_R = 12.6;       // the keeper's house is the first, nearest the lane

  function buildVillage(V) {
    var G = W.GREENS[V.isle], v = { def: V, isle: V.isle, x: G.x, y: G.h + 0.04, z: G.z, group: new THREE.Group(), houses: [], near: 0 };
    var c0 = W.toWorld(V.isle, W.GREEN.x + 1, W.GREEN.z), a;
    v.group.position.set(G.x, v.y, G.z);
    v.group.rotation.y = Math.atan2(c0.x - G.x, c0.z - G.z);         // its own +z points along the lane
    H.scene.add(v.group);
    v.group.updateMatrixWorld(true);
    if (V.isle === 0) buildFold(v); else if (V.isle === 1) buildBells(v); else if (V.isle === 2) buildRose(v); else if (V.isle === 3) buildPosts(v); else if (V.isle === 4) buildBough(v); else if (V.isle === 5) buildMere(v); else if (V.isle === 6) buildStaff(v); else if (V.isle === 7) buildPens(v); else buildRain(v);
    H.mergeStatic(v.group);                        // whatever in the landmark does not move is drawn as one
    HOUSE_DEG.forEach(function (deg) { var p = onGreen(V.isle, deg, HOUSE_R); v.houses.push(house(V.isle, p.x, p.z, G.x, G.z)); });
    /* A signpost where the lane leaves the path. */
    var sp = W.toWorld(V.isle, -3.4, 85.2), sy = W.groundAt(sp.x, sp.z), sg = new THREE.Group();
    box(0.14, 1.5, 0.14, flat(0x6a4630), 0, 0.75, 0, sg);
    box(1.0, 0.6, 0.08, flat(0xd9c08f, { map: H.woodTex }), 0, 1.35, 0, sg);
    a = W.toWorld(V.isle, 0, 85.2);
    sg.position.set(sp.x, sy, sp.z); sg.rotation.y = Math.atan2(a.x - sp.x, a.z - sp.z);
    H.scene.add(sg);
    v.sign = sg;
    H.addCollider(sp.x, sp.z, 0.25, sy + 1.7);
    H.signs.push({ x: sp.x, y: sy, z: sp.z, text: V.sign, near: false });
    villages.push(v);
    return v;
  }

  /* Where someone stands while they keep watch: beside one of their den's stones, a little further from the path.
     A bridge has a stone at each end, and its keeper waits at the end the child is coming to. */
  function watchPlace(den, side) {
    var b = den.bridge, s = den.stones[side] || den.stones[0], p, vx, vz, k;
    if (den.ring) { p = den.ring.at([141, H.RING.R + 2.9]); return { x: p.x, z: p.z, lookX: den.ring.x, lookZ: den.ring.z }; }
    if (den.court) { p = den.court.at(6.86, -8.47); return { x: p.x, z: p.z, lookX: den.court.x, lookZ: den.court.z }; }
    if (den.balance) { p = den.balance.at(6.86, -8.47); return { x: p.x, z: p.z, lookX: den.balance.x, lookZ: den.balance.z }; }
    if (den.pier) { p = den.pier.at(6.86, -8.47); return { x: p.x, z: p.z, lookX: den.pier.x, lookZ: den.pier.z }; }
    if (den.field) { p = den.field.at(6.86, -8.47); return { x: p.x, z: p.z, lookX: den.field.x, lookZ: den.field.z }; }
    if (den.cairns) { p = den.cairns.at(6.86, -8.47); return { x: p.x, z: p.z, lookX: den.cairns.x, lookZ: den.cairns.z }; }
    vx = -b.dir.z; vz = b.dir.x; k = side ? -1 : 1;
    return { x: (side ? b.B.x : b.A.x) - k * b.dir.x * 3.4 + k * vx * 5.4, z: (side ? b.B.z : b.A.z) - k * b.dir.z * 3.4 + k * vz * 5.4, lookX: s.x, lookZ: s.z };
  }
  /* The end of a bridge that is nearer the child. */
  function nearSide(den) {
    var p = H.player, s = den.stones;
    return s.length > 1 && Math.hypot(p.x - s[1].x, p.z - s[1].z) < Math.hypot(p.x - s[0].x, p.z - s[0].z) ? 1 : 0;
  }

  folk.init = function () {
    VILLAGES.forEach(buildVillage);
    FOLK.forEach(function (def) {
      var v = villages[def.isle], n = FOLK.filter(function (o) { return o.isle === def.isle; }).indexOf(def), keeper = !def.den;
      var slot = keeper ? 0 : 1 + (n % 5), home = keeper ? onGreen(def.isle, 27, 7.0) : onGreen(def.isle, HOUSE_DEG[slot] - 11, 8.3), den = def.den ? H.denById(def.den) : null;
      var body = person(def.look);
      H.scene.add(body.group);
      people.push({ def: def, den: den, village: v, house: v.houses[slot], body: body, group: body.group, home: home, side: 0, atHome: true, x: 0, y: 0, z: 0, yaw: 0, rest: 0, wave: 0, hailed: false, done: false, said: -1, t: Math.random() * 6 });
    });
    folk.people = people; folk.villages = villages;
    wire();
  };

  function shouldBeHome(P) { return !P.den || !!H.state.dens[P.den.id].medal; }
  function put(P, home) {
    var at, face;
    P.atHome = home;
    P.hailed = false;                                               // wherever they stand now, they will call out when the child comes by
    if (!home) P.side = nearSide(P.den);
    at = home ? P.home : watchPlace(P.den, P.side);
    P.x = at.x; P.z = at.z; P.y = W.groundAt(at.x, at.z);
    face = home ? { x: P.village.x, z: P.village.z } : { x: at.lookX, z: at.lookZ };
    if (!P.den) face = W.toWorld(P.def.isle, 0, 83);                // the keeper of the green looks down the lane
    P.yaw = P.rest = Math.atan2(face.x - P.x, face.z - P.z);
    P.group.position.set(P.x, P.y, P.z);
    P.group.rotation.y = P.yaw;
  }
  /* How many of an isle's five watchers are at home. */
  folk.homeCount = function (isle) { return people.filter(function (P) { return P.def.isle === isle && P.den && P.atHome; }).length; };

  /* Stand everyone where the saved game says they belong, and light the houses of those who are home. */
  folk.apply = function () {
    people.forEach(function (P) { var home = shouldBeHome(P); put(P, home); P.done = home; P.said = -1; P.house.light(home); });
  };

  /* The villager within reach of the child, if any, and how far off they are. */
  folk.near = function () {
    var p = H.player, best = null, bd = REACH, i, P, d;
    for (i = 0; i < people.length; i++) {
      P = people[i]; d = Math.hypot(p.x - P.x, p.z - P.z);
      if (d < bd && Math.abs(p.y - P.y) < 2.5) { bd = d; best = P; }
    }
    return best ? { who: best, d: bd } : null;
  };

  /* ---------- talking ---------- */
  function placeOf(P) { return !P.den ? 'keeper' : (P.atHome ? 'home' : (shouldBeHome(P) ? 'done' : 'den')); }
  /* gain: sparks just earned by what was said, shown after the words. */
  function show(text, gain) {
    var el = $('talk-text'), b;
    el.textContent = text;
    if (!gain) return;
    b = document.createElement('span');
    b.className = 'gain'; b.textContent = '+' + gain + ' sparks';
    el.appendChild(document.createTextNode(' ')); el.appendChild(b);
  }
  folk.talking = function () { return talking; };
  folk.talk = function (P) {
    var st = H.state, p = H.player;
    if (talking || H.mode !== 'play') return;
    talking = P;
    H.setMode('talk');
    p.frozen = true; p.vx = p.vz = 0;
    p.facing = Math.atan2(P.x - p.x, P.z - p.z);
    P.wave = 1.2;
    H.ui.hush(); H.ui.prompt(null);
    if (st.folk.met.indexOf(P.def.id) < 0) st.folk.met.push(P.def.id);
    $('talk-who').textContent = P.def.name;
    $('talk-craft').textContent = P.def.craft + (P.def.craft.indexOf('keeper of') === 0 ? ' in ' : ' of ') + P.village.def.name;
    $('talk-work').textContent = P.den ? 'What is your work?' : 'What is this place?';
    show(folk.greet(P.def, placeOf(P), P.den, folk.homeCount(P.def.isle)));
    $('talk').hidden = false;
    H.sfx.play('chirp');
  };
  folk.close = function () {
    if (!talking) return;
    talking = null;
    $('talk').hidden = true;
    H.player.frozen = false;
    H.setMode('play');
    H.save();
  };
  folk.ask = function (topic) {
    var P = talking, st = H.state, n;
    if (!P) return;
    H.sfx.play('pick');
    P.wave = 0.6;
    if (topic === 'way') show(folk.wayFrom(P.def, placeOf(P), st));
    else if (topic === 'work') show(folk.work(P.def, P.def.isle >= 2 && st.level === 0));
    else {
      n = folk.nextWonder(st.folk, P.def, P.said);
      P.said = n;
      if (st.folk.wonders.indexOf(folk.wonderId(P.def, n)) < 0) {              // a wonder heard for the first time is worth sparks
        st.folk.wonders.push(folk.wonderId(P.def, n));
        show(P.def.wonders[n], H.shop.EARN.wonder);
        H.fx.burst(P.x, P.y + 1.5, P.z, 0xffe9a8, 14, 1.6, 0.9, 0.5);
        H.sfx.play('moth');
      } else show(P.def.wonders[n]);
    }
  };
  folk.key = function (code) {
    if (code === 'Escape') folk.close();
    else if (code === 'Digit1' || code === 'Numpad1') folk.ask('way');
    else if (code === 'Digit2' || code === 'Numpad2') folk.ask('work');
    else if (code === 'Digit3' || code === 'Numpad3') folk.ask('wonder');
  };
  /* Every wonder heard so far, for the journal: who told it, where they live, and the words. */
  folk.heard = function () {
    var st = H.state.folk, out = [];
    FOLK.forEach(function (v) { v.wonders.forEach(function (w, n) { if (st.wonders.indexOf(folk.wonderId(v, n)) >= 0) out.push({ who: v.name + ', ' + v.craft, isle: v.isle, text: w }); }); });
    return out;
  };
  function wire() {
    $('talk-close').addEventListener('click', folk.close);
    $('talk-way').addEventListener('click', function () { H.sfx.init(); folk.ask('way'); });
    $('talk-work').addEventListener('click', function () { H.sfx.init(); folk.ask('work'); });
    $('talk-wonder').addEventListener('click', function () { H.sfx.init(); folk.ask('wonder'); });
  }

  /* A bell's note, quieter the further off the child is. */
  function chime(freq, near) {
    var s = H.sfx;
    if (near <= 0 || !s.on || !s.ctx || s.ctx.state !== 'running') return;
    try { s.tone(freq, freq, 1.3, 'sine', 0.05 * near); s.tone(freq * 2.76, freq * 2.76, 0.4, 'sine', 0.012 * near); } catch (e) { /* a bell is never worth a crash */ }
  }

  /* ---------- per frame: who stands where, who turns to look, and the landmarks that move ---------- */
  folk.update = function (dt) {
    var p = H.player, cam = H.camera.position, title = H.mode === 'title', play = H.mode === 'play', i, P, d, want, v, other, push;
    for (i = 0; i < people.length; i++) {
      P = people[i];
      d = Math.hypot(p.x - P.x, p.z - P.z);
      want = shouldBeHome(P);
      if (want && !P.done) { P.done = true; P.hailed = false; }      // their den has just been finished: they will say thank you
      /* Someone whose den is finished goes home once the child is too far off to see them go.
         A bridge keeper who is still waiting crosses to the end the child is coming to, on the same condition. */
      if (P !== talking) {
        if (P.atHome !== want && (title || d > 30)) { put(P, want); P.house.light(want); }
        else if (!P.atHome && !want && P.den.stones.length > 1 && (title || d > 45)) {
          other = P.den.stones[1 - P.side];
          if (Math.hypot(p.x - other.x, p.z - other.z) + 6 < Math.hypot(p.x - P.den.stones[P.side].x, p.z - P.den.stones[P.side].z)) put(P, false);
        }
      }
      P.group.visible = title || Math.hypot(cam.x - P.x, cam.z - P.z) < 150;
      if (!P.group.visible) continue;
      /* Nobody can be walked through. */
      if (play && d < 0.75 && d > 0.001 && Math.abs(p.y - P.y) < 1.5) { push = (0.75 - d) / d; p.x += (p.x - P.x) * push; p.z += (p.z - P.z) * push; }
      /* They turn to face the child when the child is close, and wave the first time. */
      want = !title && d < 9 ? Math.atan2(p.x - P.x, p.z - P.z) : P.rest;
      P.yaw += H.angDiff(P.yaw, want) * Math.min(1, dt * 5);
      P.group.rotation.y = P.yaw;
      P.t += dt;
      P.group.position.y = P.y + Math.abs(Math.sin(P.t * 1.7)) * 0.03;
      if (play && !P.hailed && d < 7.5 && !p.frozen && H.ui.quiet()) {
        P.hailed = true; P.wave = 1.6;
        H.ui.say(P.def.name, !P.den ? 'Welcome to ' + P.village.def.name + '!' : (P.atHome ? 'Hello again! Come and talk.' : (shouldBeHome(P) ? 'You did it! Thank you!' : 'Over here! I keep watch at ' + P.den.name + '.')), 4);
      }
      if (P.wave > 0) P.wave -= dt;
      P.body.arm.rotation.z += ((P.wave > 0 ? 2.5 + Math.sin(P.t * 11) * 0.4 : 0.15) - P.body.arm.rotation.z) * Math.min(1, dt * 10);
    }
    /* While two people talk, the picture is slid up the screen, so that they stand clear of the panel of words.
       Only the picture moves: the camera stays where it is, so it cannot end up inside a wall. */
    want = talking ? (H.aspect >= 1 ? 0.17 : 0.24) : 0;
    if (lift || want) {
      lift += (want - lift) * Math.min(1, dt * 7);
      if (!want && lift < 0.002) { lift = 0; H.camera.clearViewOffset(); }
      else H.camera.setViewOffset(1000 * H.aspect, 1000, 0, lift * 1000, 1000 * H.aspect, 1000);      // the first two numbers also set the camera's shape, so they must be the screen's own
    }
    /* Nothing of a village is drawn from further off than the haze reaches. */
    cullT -= dt;
    if (cullT <= 0) {
      cullT = 0.25;
      for (i = 0; i < villages.length; i++) {
        v = villages[i];
        d = Math.hypot(cam.x - v.x, cam.z - v.z);
        v.group.visible = v.sign.visible = title || d < 300;
        v.houses.forEach(function (h) { h.group.visible = v.group.visible; });
        v.near = title ? 0 : clamp(1 - (Math.hypot(p.x - v.x, p.z - v.z) - 8) / 40, 0, 1);      // 1 on the green, 0 from 48 metres off
      }
    }
    /* The Twin Bells keep time: twelve beats to a round. */
    v = villages[1];
    beatT += dt;
    if (beatT >= 0.75) {
      beatT -= 0.75; beat = beat % folk.BEATS + 1;
      v.stones.forEach(function (m, k) { m.emissive.setHex(k + 1 === beat ? 0xffb860 : 0x000000); });
      if (beat % folk.BELLS[0] === 0) { v.bells[0].swing = 1; chime(783.99, v.near); }
      if (beat % folk.BELLS[1] === 0) { v.bells[1].swing = 1; chime(523.25, v.near); }
    }
    v.bells.forEach(function (b) { if (b.swing > 0) b.swing = Math.max(0, b.swing - dt * 0.9); b.pivot.rotation.z = Math.sin(b.swing * 14) * 0.32 * b.swing; });
    /* The Wind Rose's vane turns one point, a half quarter turn, every few seconds. */
    v = villages[2];
    vaneT += dt;
    if (vaneT >= 2.6) { vaneT -= 2.6; vaneStep++; }
    v.vane.rotation.y += H.angDiff(v.vane.rotation.y, -vaneStep * H.TAU / folk.ROSE) * Math.min(1, dt * 6);
    /* The Bough Balance stirs a little in the air, and always comes back to level. */
    swayT += dt;
    villages[4].bough.rotation.z = Math.sin(swayT * 0.9) * 0.012;
    /* The Tide Staff's ring climbs 12 marks and sinks 12, and the float on the water bobs. */
    v = villages[6];
    v.ring.position.y = FOOT + folk.tideAt(swayT) * BAND;
    v.float.position.y = 0.62 + Math.sin(swayT * 1.3) * 0.04;
    /* Smoke from the chimneys of those who are home. */
    smokeT -= dt;
    if (smokeT <= 0 && !title) {
      smokeT = 0.35;
      v = villages[H.isleNow || 0];
      if (v.near > 0) v.houses.forEach(function (h) { if (h.lit && Math.random() < 0.5) H.fx.emit(h.smoke.x, h.smoke.y, h.smoke.z, (Math.random() - 0.5) * 0.2, 0.7 + Math.random() * 0.4, (Math.random() - 0.5) * 0.2, 0xb9b4c4, 2.6, -0.05); });
    }
  };
  /* For testing: where the beat and the vane stand. */
  folk.clock = function () { return { beat: beat, vane: vaneStep, tide: folk.tideAt(swayT) }; };
})(typeof window !== 'undefined' ? window : globalThis);
