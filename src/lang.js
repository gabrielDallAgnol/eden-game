// Eden: the words on the panel in English or Portuguese, and a picture for every card so it can be read without words.
// The long story lines (the chronicle, what is said when an idea is learned) stay in English for now.
(function () {
  let lang = 'en';
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q) localStorage.setItem('eden.lang', q);
    lang = q || localStorage.getItem('eden.lang') || ((navigator.language || '').toLowerCase().startsWith('pt') ? 'pt' : 'en');
  } catch (e) { lang = (navigator.language || '').toLowerCase().startsWith('pt') ? 'pt' : 'en'; }
  if (lang !== 'pt') lang = 'en';

  /* a picture for each want and each thing */
  const NEED_ICON = { cold: '❄️', hunger: '🍽️', spoil: '🦠', water: '🪣', danger: '🐺', flood: '🌊', toil: '🎒', crowd: '🏚️', loss: '🪦', reckon: '🧮', cross: '🏞️',
    sick: '🤒', order: '😠', meat: '🍖', dark: '🌑', far: '🧺', ill: '🤢', miss: '🏹' };
  const HAVE_ICON = { wood: '🪵', stone: '🪨', earth: '🟫', water: '💧', fire: '🔥', seed: '🌾', beast: '🐄', milk: '🥛', herbs: '🌿', elder: '👴', bark: '🌳', clay: '🏺',
    reeds: '🎋', fibre: '🧶', nuts: '🌰', flint: '🔪', hide: '🦌', bone: '🦴', cord: '🪢', tar: '🫗' };

  const PT_NEED = { cold: 'frio', hunger: 'fome', spoil: 'comida estragando', water: 'água longe', danger: 'lobos', flood: 'enchentes', toil: 'cargas pesadas',
    crowd: 'gente demais sob um teto', loss: 'os mortos', reckon: 'coisas demais para lembrar', cross: 'rios para atravessar', sick: 'febre', order: 'brigas',
    meat: 'sem carne', dark: 'o escuro', far: 'comida longe', ill: 'doença', miss: 'caçadas vazias' };
  const PT_SPECIAL = { 'no roof': 'sem teto', 'the fire dies at night': 'o fogo apaga à noite' };
  const PT_HAVE = { wood: 'madeira', stone: 'pedra', earth: 'terra', water: 'água', fire: 'fogo', seed: 'sementes', beast: 'um animal manso', milk: 'leite',
    herbs: 'ervas', elder: 'um ancião de confiança', bark: 'casca de árvore', clay: 'argila', reeds: 'juncos', fibre: 'fibra', nuts: 'nozes', flint: 'sílex',
    hide: 'peles', bone: 'osso', cord: 'corda', tar: 'piche' };
  const PT_IDEA = { fire: 'o fogo', hut: 'cabanas', house: 'casas', masonry: 'alvenaria', farm: 'plantar', plough: 'o arado', pottery: 'cerâmica', granary: 'o celeiro',
    well: 'o poço', irrigation: 'irrigação', palisade: 'a paliçada', wheel: 'a carroça', tools: 'ferramentas', medicine: 'remédios', writing: 'marcas de contagem',
    council: 'o conselho', cheese: 'queijo', rites: 'ritos para os mortos', bridge: 'a ponte', midden: 'a fossa', concrete: 'concreto', tent: 'um abrigo de galhos',
    fish: 'pescar', hunt: 'a lança', gather: 'o bastão de cavar', store: 'um esconderijo de comida', nightfire: 'manter o fogo à noite', flake: 'pedras afiadas',
    spring: 'beber água corrente', smoke: 'defumar comida', grave: 'sepulturas', cord: 'corda', tar: 'piche de bétula', daub: 'paredes de barro',
    clothes: 'roupas costuradas', capes: 'capas', needle: 'a agulha', nets: 'redes', harpoons: 'arpões', quern: 'a pedra de moer', oven: 'o forno de terra',
    sickle: 'a foice', harenets: 'redes para lebres', thrower: 'o propulsor de lança', bow: 'o arco', pits: 'covas de guardar', ferment: 'peixe fermentado' };

  /* the fixed lines of the panel */
  const PT = {
    'They feel': 'Sentem', 'They have': 'Têm', 'Land': 'Natureza', 'Beasts': 'Animais', 'Made': 'Feito', 'more': 'mais', 'less': 'menos', 'soon: ': 'em breve: ',
    'They know nothing yet. ': 'Ainda não sabem nada. ',
    'Start here: tap “%1”, then “%2”.': 'Comece aqui: toque em “%1”, depois em “%2”.',
    'New: %1. ': 'Novo: %1. ', 'Something they have may help.': 'Algo que eles têm pode ajudar.',
    'Ready now: %1. Tap it, then a thing they have.': 'Pronto agora: %1. Toque nisso, depois em algo que eles têm.',
    ' They keep looking at the %1.': ' Eles não param de olhar para: %1.',
    'Nothing pressing yet. Next: %1 (%2%).': 'Nada urgente ainda. Próximo: %1 (%2%).',
    ' Time can run faster: the 1x button.': ' O tempo pode correr mais rápido: o botão 1x.',
    'They learn only what you show them. Tap a want, then a thing they have. A red card can be answered now.': 'Eles só aprendem o que você mostra. Toque numa necessidade, depois em algo que eles têm. Um cartão vermelho pode ser respondido agora.',
    'They learn only what you show them. A red card can be answered now.': 'Eles só aprendem o que você mostra. Um cartão vermelho pode ser respondido agora.',
    'They work things out alone, slowly. Showing them is quicker: tap a want, then a thing.': 'Eles descobrem as coisas sozinhos, devagar. Mostrar é mais rápido: toque numa necessidade, depois numa coisa.',
    '%1. Now tap something they have.': '%1. Agora toque em algo que eles têm.',
    'The %1. Now tap a want to put it to.': '%1. Agora toque numa necessidade para usar isso.',
    'Learned: %1!': 'Aprenderam: %1!', 'Nothing comes of it.': 'Nada acontece.', 'They know that already.': 'Eles já sabem isso.',
    'Not felt yet: %1. Help them more, and the most trusting will learn ahead.': 'Ainda não sentem %1. Ajude mais, e quem mais confia em você vai aprender antes.',
    'Not yet: something must come first.': 'Ainda não: falta aprender algo antes.', 'That belongs to an age after wood.': 'Isso é de uma era depois da madeira.',
    'Nothing weighs on them just now.': 'Nada os incomoda agora.', 'They also work things out alone': 'também descobrem sozinhos',
    /* the helping hand, the asks at the fire, what the fire shows, the time away */
    'shelter': 'o abrigo', 'hut': 'a cabana', 'house': 'a casa', 'well': 'o poço', 'storehouse': 'o armazém', 'granary': 'o celeiro', 'kiln': 'o forno', 'workshop': 'a oficina', 'pen': 'o curral',
    "healer's house": 'a casa do curandeiro', 'tally house': 'a casa de contas', 'dairy': 'a leiteria', 'hall': 'o salão', 'shrine': 'o santuário', 'longhouse': 'a casa comprida', 'pit house': 'a casa-cova', 'building': 'a construção',
    'Set down in the pen: it is kept with the herd now.': 'Solto no curral: agora fica com o rebanho.',
    'Picked, and set down at the door of those who asked.': 'Colhido, e deixado na porta de quem pediu.',
    'Picked, and set down in the store by the fire.': 'Colhido, e deixado na reserva junto ao fogo.',
    'Reaped before the frost or the deer could have it: it is in their larder.': 'Colhido antes da geada ou dos cervos: está na despensa deles.',
    'The crop is not ripe enough to cut yet.': 'A plantação ainda não está madura para colher.',
    'Nothing left standing on this lot.': 'Não sobrou nada em pé neste lote.',
    'Milked: a pail for the store. It will not keep long.': 'Ordenhada: um balde para a reserva. Não dura muito.',
    'She has been milked today.': 'Ela já foi ordenhada hoje.', 'She is too thin to give milk.': 'Ela está magra demais para dar leite.',
    'Sent running, away from the houses.': 'Saiu correndo, para longe das casas.', 'Startled: it runs for cover.': 'Assustado: corre para se esconder.',
    'The fire is beaten out.': 'O fogo foi apagado.', 'The trees on the plot are down: timber for the build.': 'As árvores do lote foram derrubadas: madeira para a obra.',
    'The %1 wants %2 before it can go higher. Hold a pile of it, or a tree, and set it down here.': 'Para %1 subir mais, falta: %2. Segure uma pilha, ou uma árvore, e solte aqui.',
    '%1 log': '%1 tora', '%1 logs': '%1 toras', '%1 stone': '%1 pedra', '%1 stones': '%1 pedras', ' and ': ' e ',
    'The %1 goes up under your hand.': 'Sob a sua mão, %1 vai subindo.', 'The %1 is a stage higher.': 'Mais uma etapa: %1 subiu.', 'The %1 stands.': 'Pronto: %1 está de pé.',
    'Laid on the plot: it is in the build now.': 'Colocado no lote: já faz parte da obra.', 'Laid, and put up: the building is a stage higher.': 'Colocado e erguido: a obra subiu uma etapa.',
    'The last of it is up. It stands.': 'A última parte subiu. Está de pé.', 'The plot has enough of that for now: it lies beside it.': 'O lote já tem o bastante disso por ora: ficou ao lado.',
    'The last log is laid. The bridge is open.': 'A última tora foi colocada. A ponte está aberta.',
    'Set down at their door: it is in their larder.': 'Deixado na porta: está na despensa deles.', 'Set down at their door: split for their hearth.': 'Deixado na porta: rachado para a lareira deles.',
    'Has asked at the fire:': 'Pediu junto ao fogo:',
    '%1 building going up: set logs or stone on it, then touch it': '%1 obra em andamento: solte toras ou pedra nela, depois toque',
    '%1 buildings going up: set logs or stone on one, then touch it': '%1 obras em andamento: solte toras ou pedra numa delas, depois toque',
    'A bridge is being laid: set logs on the ford': 'Uma ponte está sendo feita: solte toras no vau',
    'The crop is nearly ripe on %1 tiles: touch a lot to reap it before frost or deer have it': 'A plantação está quase madura em %1 casas: toque num lote para colher antes da geada ou dos cervos',
    'Fruit hangs on %1 tiles near the fire: touch it to pick it for them': 'Há frutas em %1 casas perto do fogo: toque para colher para eles',
    '%1 cow not milked today: touch her': '%1 vaca sem ordenhar hoje: toque nela', '%1 cows not milked today: touch one': '%1 vacas sem ordenhar hoje: toque numa',
    'A beast of prey is close to the houses: touch it to send it running': 'Um predador está perto das casas: toque nele para espantar',
    'Fire is burning near the houses: touch it to beat it out': 'Há fogo perto das casas: toque para apagar',
    'At the fire': 'Junto ao fogo', 'Nobody is asking for anything just now.': 'Ninguém está pedindo nada agora.',
    'Those who believe someone is there, and do not fear it, come here to ask when their own means have failed. Help them, and more will believe.': 'Quem acredita que há alguém ali, e não tem medo, vem aqui pedir quando não consegue sozinho. Ajude, e mais gente vai acreditar.',
    'helped, not yet enough': 'ajudado, ainda não o bastante', 'hopes for %1 more day': 'espera mais %1 dia', 'hopes for %1 more days': 'espera mais %1 dias', 'Show me': 'Mostrar',
    'Work a hand could do': 'Trabalho que uma mão pode fazer', 'Nothing is waiting just now. They manage on their own.': 'Nada à espera agora. Eles se viram sozinhos.',
    'They would do all of this themselves, later. What you show them with the cards is seen here, in the fire.': 'Eles fariam tudo isso sozinhos, mais tarde. O que você mostra com os cartões é visto aqui, no fogo.',
    'While you were away': 'Enquanto você esteve fora', '%1 day passed in the valley.': 'Passou %1 dia no vale.', '%1 days passed in the valley.': 'Passaram %1 dias no vale.',
    '%1 child was born.': 'Nasceu %1 criança.', '%1 children were born.': 'Nasceram %1 crianças.', '%1 person died.': 'Morreu %1 pessoa.', '%1 people died.': 'Morreram %1 pessoas.',
    '%1 new roof stands.': '%1 teto novo de pé.', '%1 new roofs stand.': '%1 tetos novos de pé.',
    '%1 person is asking for you at the fire.': '%1 pessoa está pedindo por você junto ao fogo.', '%1 people are asking for you at the fire.': '%1 pessoas estão pedindo por você junto ao fogo.',
    'Waiting for your hand': 'À espera da sua mão',
    'They saw it in the fire, and will not wait to try it.': 'Viram no fogo, e não vão esperar para tentar.', 'They saw it in the fire, and fear what showed it.': 'Viram no fogo, e têm medo de quem mostrou.',
    'Hold them, and set them down at their own door.': 'Segure a pessoa e solte na porta da casa dela.', 'Touch the beast to send it running, or hold it and set it down far away.': 'Toque no animal para espantar, ou segure e solte bem longe.',
    'Hold meat and set it at their door, or touch fruit where it hangs: it goes to them.': 'Segure carne e solte na porta deles, ou toque em frutas: vão para eles.',
    'Hold logs, or a whole tree, and set them at their door.': 'Segure toras, ou uma árvore inteira, e solte na porta deles.',
    'Set logs or stone on the plot, then touch it to put it up.': 'Solte toras ou pedra no lote, depois toque para erguer.',
    'Hold a deer or a cow and set it down at the pen.': 'Segure um cervo ou uma vaca e solte no curral.', 'Hold a rabbit and set it down beside the child.': 'Segure um coelho e solte ao lado da criança.',
    'Hold a tree and set it down by their door.': 'Segure uma árvore e solte perto da porta deles.',
    /* the ladder of roofs, a building's card, a building finished */
    'lodge': 'a tenda de varas', 'bridge': 'a ponte', 'fence': 'a cerca', "mason's yard": 'o canteiro de pedra', 'smithy': 'a forja', 'lime kiln': 'o forno de cal', 'church': 'a igreja',
    '%1 has a better roof: the %2 is rebuilt as %3.': '%1 tem um teto melhor: em vez de %2, agora é %3.', 'A better roof: the %1 is rebuilt as %2.': 'Um teto melhor: em vez de %1, agora é %2.',
    'Built: %1 stands, for %2.': 'Pronto: %1 está de pé, para %2.', 'Built: %1 stands.': 'Pronto: %1 está de pé.',
    'Set down at their door: they know a better roof, and have begun to rebuild this one. Touch it to help put it up.': 'Deixado na porta: eles conhecem um teto melhor e começaram a reconstruir este. Toque para ajudar a erguer.',
    '%1 living under this roof': '%1 pessoas morando sob este teto', '%1 floors': '%1 andares',
    'Being rebuilt from %1: stage %2 of %3. They live in it meanwhile.': 'Em reconstrução (era %1): etapa %2 de %3. Eles continuam morando aqui.',
    'Going up: stage %1 of %2.': 'Em obra: etapa %1 de %2.', 'It is for %1.': 'É para %1.',
    'It wants %1 before it can go higher. Hold a pile of it, or a whole tree, and set it down here.': 'Falta: %1 para subir mais. Segure uma pilha, ou uma árvore inteira, e solte aqui.',
    'What it needs is on the plot. Touch it to put your strength to it.': 'O material já está no lote. Toque para ajudar com a sua força.',
    'Lives here: %1.': 'Moram aqui: %1.', 'Room for %1.': 'Cabem %1.', 'Nobody lives here now.': 'Ninguém mora aqui agora.',
    'Larder: %1': 'Despensa: %1', 'empty': 'vazia', 'short of food': 'falta comida', 'firewood: %1': 'lenha: %1', 'they have felt the cold here': 'passaram frio aqui',
    'grain': 'grãos', 'meat': 'carne', 'fish': 'peixe', 'fruit and roots': 'frutas e raízes', 'greens': 'verduras', 'milk': 'leite', 'cheese': 'queijo', 'pots': 'potes', 'tools': 'ferramentas', 'carts': 'carroças',
    'They mean to rebuild it as %1 when hands are free. Set logs or a tree at the door to begin it now.': 'Eles querem reconstruir como %1 quando houver mãos livres. Solte toras ou uma árvore na porta para começar agora.',
    'They know how to build %1, but are warm enough here not to bother. Set logs or a tree at the door and they will begin.': 'Eles sabem construir %1, mas estão aquecidos o bastante para não se incomodar. Solte toras ou uma árvore na porta e eles começam.',
    'They would rebuild it as %1, but must see to food first. Set logs or a tree at the door to begin it for them.': 'Eles reconstruiriam como %1, mas precisam cuidar da comida primeiro. Solte toras ou uma árvore na porta para começar por eles.',
    'They know how to build %1, but another household lives on the floor above.': 'Eles sabem construir %1, mas outra família mora no andar de cima.',
    'After that: %1. Wanting for it: %2.': 'Depois disso: %1. Falta para isso: %2.', 'It could become %1. Wanting for it: %2.': 'Pode virar %1. Falta para isso: %2.',
    'This is the best roof they can build in this age.': 'Este é o melhor teto que eles podem construir nesta era.',
    'Works here: %1.': 'Trabalham aqui: %1.', 'Nobody works here yet.': 'Ninguém trabalha aqui ainda.', 'Makes: %1.': 'Faz: %1.',
    /* one way of doing things: showing them something from a card */
    'Lifted off its ground: %1.': 'Levantado do chão: %1.', 'Set down on the ground: it lies there for whoever fetches it.': 'Deixado no chão: fica ali para quem for buscar.',
    'Show them something': 'Mostre algo a eles', 'They have: tap one to put it to that': 'Eles têm: toque em um para juntar com isso',
    'A red one can be answered now: tap it, then something they have.': 'O vermelho pode ser respondido agora: toque nele, depois em algo que eles têm.',
    'They feel %1, and something they have could answer it. Tap one of them, a building or the fire, and show them.': 'Eles sentem: %1, e algo que eles têm pode resolver. Toque em uma pessoa, numa construção ou no fogo, e mostre.',
    'Tap a person, a building or the fire. Choose what they feel, then something they have.': 'Toque numa pessoa, numa construção ou no fogo. Escolha o que eles sentem, depois algo que eles têm.',
    'Just now: %1.': 'Agora: %1.', 'hungry': 'com fome', 'cold': 'com frio', 'ill': 'doente', 'grieving': 'de luto', 'afraid': 'com medo', 'too hot': 'com calor',
    'Asked of you': 'Pedem a você',
    'They would do all of this work themselves, later. What you show them is seen here, in the fire.': 'Eles fariam todo esse trabalho sozinhos, mais tarde. O que você mostra é visto aqui, no fogo.',
    'Year %1': 'Ano %1', 'spring': 'primavera', 'summer': 'verão', 'autumn': 'outono', 'winter': 'inverno', 'Town': 'Vila', '%1 people': '%1 pessoas', '%1 roofs': '%1 tetos', '%1 roof': '%1 teto', '%1 of %2 ideas known': '%1 de %2 ideias conhecidas'
  };
  const fill = (s, a) => s.replace(/%(\d)/g, (m, i) => a[i - 1] === undefined ? '' : a[i - 1]);
  const cap = w => w ? w.charAt(0).toUpperCase() + w.slice(1) : w;

  window.EdenLang = {
    lang, pt: lang === 'pt',
    /* a fixed line, with its blanks filled */
    t: (s, ...a) => fill(lang === 'pt' && PT[s] !== undefined ? PT[s] : s, a),
    /* whether a fixed line has its Portuguese (for the consistency check) */
    has: s => PT[s] !== undefined, hasIcon: (kind, k) => !!(kind === 'need' ? NEED_ICON[k] : HAVE_ICON[k]), hasWord: (kind, k) => !!(kind === 'need' ? PT_NEED[k] : kind === 'have' ? PT_HAVE[k] : PT_IDEA[k]),
    /* the word on a want card: picture, then the word */
    need: (k, word) => { const soon = /^soon: /.test(word || ''), w = (word || '').replace(/^soon: /, ''); let tr = w;
      if (lang === 'pt') tr = PT_SPECIAL[w] || PT_NEED[k] || w;
      return (NEED_ICON[k] ? NEED_ICON[k] + ' ' : '') + (soon ? (lang === 'pt' ? 'em breve: ' : 'soon: ') : '') + (soon ? tr : cap(tr)); },
    needWord: (k, word) => lang === 'pt' ? (PT_SPECIAL[word] || PT_NEED[k] || word) : word,
    have: (k, word) => (HAVE_ICON[k] ? HAVE_ICON[k] + ' ' : '') + (lang === 'pt' ? PT_HAVE[k] || word : word),
    haveWord: (k, word) => lang === 'pt' ? PT_HAVE[k] || word : word,
    idea: (k, word) => lang === 'pt' ? PT_IDEA[k] || word || k : word || k,
    set: l => { try { localStorage.setItem('eden.lang', l); } catch (e) { /* ignore */ } }
  };
})();
