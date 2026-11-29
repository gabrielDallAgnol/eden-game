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
    'Year %1': 'Ano %1', 'spring': 'primavera', 'summer': 'verão', 'autumn': 'outono', 'winter': 'inverno', 'Town': 'Vila', '%1 people': '%1 pessoas', '%1 roofs': '%1 tetos', '%1 roof': '%1 teto', '%1 of %2 ideas known': '%1 de %2 ideias conhecidas'
  };
  const fill = (s, a) => s.replace(/%(\d)/g, (m, i) => a[i - 1] === undefined ? '' : a[i - 1]);
  const cap = w => w ? w.charAt(0).toUpperCase() + w.slice(1) : w;

  window.EdenLang = {
    lang, pt: lang === 'pt',
    /* a fixed line, with its blanks filled */
    t: (s, ...a) => fill(lang === 'pt' && PT[s] !== undefined ? PT[s] : s, a),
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
