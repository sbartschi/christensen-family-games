/* Bartschi Jeopardy. Rounds 1 and 2 are written here; the Family Round is built from the sign-up answers.
   "img" is optional: save the picture in images/ with that file name and it appears with the clue. */
(function () {
  'use strict';
  function c(q, a, img, note) { return { q: q, a: a, img: img || '', note: note || '' }; }
  window.BARTSCHI_ROUND1 = [
    { name: 'Disney Movies', sub: 'Name the movie', clues: [
      c('A toy cowboy gets jealous when a space ranger shows up in Andy’s room', 'Toy Story', 'toy-story.jpg'),
      c('A queen with ice powers runs away and her sister goes after her', 'Frozen', 'frozen.jpg'),
      c('A chief’s daughter sails past the reef with the demigod Maui', 'Moana', 'moana.jpg'),
      c('A hotshot race car gets stranded in a sleepy town on Route 66', 'Cars', 'cars.jpg'),
      c('A young man has to prove himself a true hero before he can go back home', 'Hercules', 'hercules.jpg')
    ]},
    { name: 'Star Wars Facts', sub: 'The story', clues: [
      c('Who is Luke Skywalker’s twin sister?', 'Princess Leia'),
      c('Who is Luke and Leia’s father?', 'Anakin Skywalker, also known as Darth Vader'),
      c('Which small green Jedi Master trains Luke on the swamp planet Dagobah?', 'Yoda'),
      c('Which Jedi trained Anakin and later watched over Luke on Tatooine?', 'Obi-Wan Kenobi'),
      c('Who is Luke and Leia’s mother?', 'Padmé Amidala')
    ]},
    { name: 'Video Games', sub: 'Name the game', clues: [
      c('Players mine blocks, build anything they like, and run from Creepers', 'Minecraft', 'minecraft.jpg'),
      c('Rocket-powered cars play soccer with a giant ball', 'Rocket League', 'rocket-league.jpg'),
      c('Players fight as stormtroopers, rebels, Jedi and Sith in huge online battles', 'Star Wars Battlefront', 'battlefront.jpg'),
      c('Players choose the Horde or the Alliance and quest across Azeroth', 'World of Warcraft', 'wow.jpg'),
      c('A lone warrior faces a dragon in a snowy northern land', 'Skyrim', 'skyrim.jpg')
    ]},
    { name: 'Florida Man or Myth?', sub: 'True or false', clues: [
      c('True or false: a Florida man tossed a live alligator through a Wendy’s drive-thru window', 'True', '', 'It happened in 2015. The gator was about 3.5 feet long'),
      c('True or false: a Florida man tried to mail himself to his cousin in a refrigerator box to skip the airfare', 'False', '', 'We made this one up'),
      c('True or false: a Florida man was arrested after calling 911 to complain that his clams were too small', 'True', '', 'Stuart, Florida, 2017'),
      c('True or false: a Florida man trained his parrot to call in sick to work for him', 'False', '', 'We made this one up'),
      c('True or false: a Florida man tried to cross the Atlantic Ocean in a giant homemade hamster wheel', 'True', '', 'The Coast Guard stopped him off Georgia in 2023')
    ]}
  ];
  window.BARTSCHI_ROUND2 = [
    { name: 'Montana Griz', sub: 'Grizzlies facts', clues: [
      c('What are the two official colors of the Montana Grizzlies?', 'Maroon and silver'),
      c('Which in-state rival do the Griz play in the Brawl of the Wild?', 'The Montana State Bobcats'),
      c('What is the name of the Griz mascot?', 'Monte'),
      c('What is the name of the stadium where the Griz play football?', 'Washington-Grizzly Stadium'),
      c('In what year did the Griz football team win its first national championship?', '1995')
    ]},
    { name: 'Name That Cheese', sub: 'Name the cheese', clues: [
      c('A firm cheese, often orange or white, that is the classic choice for mac and cheese', 'Cheddar', 'cheddar.jpg'),
      c('A pale cheese full of round holes', 'Swiss', 'swiss.jpg'),
      c('A soft French cheese with an edible white rind', 'Brie', 'brie.jpg'),
      c('A crumbly, salty white cheese from Greece, stored in brine', 'Feta', 'feta.jpg'),
      c('A mild, nutty Dutch cheese that often comes in wheels coated in wax', 'Gouda', 'gouda.jpg')
    ]},
    { name: 'Montana Cities', sub: 'Name the city', clues: [
      c('Home of the University of Montana, where the Clark Fork River runs through town', 'Missoula', 'missoula.jpg'),
      c('Home of Montana State University, near Big Sky ski country', 'Bozeman', 'bozeman.jpg'),
      c('The largest city in Montana, lined by sandstone cliffs called the Rims', 'Billings', 'billings.jpg'),
      c('The state capital, where the main street is called Last Chance Gulch', 'Helena', 'helena.jpg'),
      c('A city on the Missouri River known for its waterfalls and the C.M. Russell Museum', 'Great Falls', 'great-falls.jpg')
    ]},
    { name: '80s Pop', sub: 'Name the artist', clues: [
      c('Who released the album Thriller in 1982?', 'Michael Jackson'),
      c('Who had a hit with Like a Virgin?', 'Madonna'),
      c('Who sang Girls Just Want to Have Fun?', 'Cyndi Lauper'),
      c('Which British duo sang Wake Me Up Before You Go-Go?', 'Wham!'),
      c('Which band had a hit with Africa?', 'Toto')
    ]}
  ];
  var FAMILY = { color: 'Favorite color', movie: 'Favorite movie', food: 'Favorite food', band: 'Favorite band', live: 'Dream place to live' };
  function hash(t) { var h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }
  function familyRound(data) {
    var out = [];
    (window.FAMILY_QUESTIONS || []).forEach(function (question, q) {
      if (!FAMILY[question.id]) return;
      var who = new Map();
      data.people.forEach(function (p) { var v = p.a[q]; if (v === '(no answer)') return; if (!who.has(v)) who.set(v, []); who.get(v).push(p.n); });
      var picks = Array.from(who.keys()).sort(function (x, y) { return hash(q + x) - hash(q + y); }).slice(0, 5)
        .sort(function (x, y) { return who.get(y).length - who.get(x).length; });
      out.push({ name: FAMILY[question.id], sub: 'Name the person', clues: picks.map(function (v) {
        return c(data.questions[q] + ': ' + v + '. Who is it?', who.get(v).slice().sort().join(', '), '', who.get(v).length > 1 ? 'Any one of these names counts' : '');
      }) });
    });
    return out;
  }
  /* Round 1 with the owner's edits laid over it. */
  window.bartschiRound = function (cats) {
    return cats.map(function (cat) {
      return { name: window.Edits.get('cat', cat.name), sub: cat.sub, clues: cat.clues.map(function (cl) {
        var v = window.Edits.get('clue', cl.q + '|' + cl.a), e = typeof v === 'object';
        return { q: e ? v.q : cl.q, a: e ? v.a : cl.a, img: cl.img, note: cl.note };
      }) };
    });
  };
  var SHORT = ['Disney Movies', 'Star Wars Facts', 'Video Games', 'Florida Man or Myth?', 'Name That Cheese', 'Montana Cities'];
  /* len 1: one short round; 2: both written rounds; 3: plus the Family Round */
  window.bartschiLength = function (game, len) {
    if (len === 1) {
      var cats = window.BARTSCHI_ROUND1.concat(window.BARTSCHI_ROUND2).filter(function (c) { return SHORT.indexOf(c.name) >= 0; });
      return { rounds: [{ name: 'Round 1', base: 100, categories: window.bartschiRound(cats) }] };
    }
    return { rounds: len === 2 ? game.rounds.slice(0, 2) : game.rounds };
  };
  window.bartschiGame = function (data) {
    var rounds = [{ name: 'Round 1', base: 100, categories: window.bartschiRound(window.BARTSCHI_ROUND1) },
      { name: 'Round 2', base: 200, categories: window.bartschiRound(window.BARTSCHI_ROUND2) }];
    if (data && data.people.length >= 2) rounds.push({ name: 'Family Round', base: 300, categories: familyRound(data) });
    return { rounds: rounds };
  };
})();
