/**
 * Original pixel art for Socotra Void Casino, drawn as character grids (8×8, or 16×16 for the logo).
 * Each character maps to a colour in PALETTE ('.' is transparent).
 */
export const PALETTE: Record<string, string> = {
  k: '#140d22',
  y: '#FFD700',
  o: '#B8860B',
  w: '#fff6b0',
  h: '#ffffff',
  d: '#5ef2e8',
  D: '#1fa3a0',
  e: '#00C878',
  E: '#00824d',
  r: '#e03a3a',
  R: '#7a1010',
  g: '#a8a8a8',
  G: '#4a4a4a',
  b: '#a06a35',
  B: '#5a3a1a',
  p: '#f4a6b6',
  P: '#c96a7e',
  u: '#4a86e8',
  U: '#1d3a7a',
  c: '#5cb85c',
  C: '#1e5e20',
  l: '#2546b8',
  s: '#e0b48a',
  S: '#a87850',
  v: '#b06ae0',
  V: '#4b1a7a',
  n: '#7a2a2a',
  f: '#ff8c1a',
  t: '#3fd0c0',
  a: '#f2d16b',
  m: '#6e4a2e',
  // Void / End palette
  z: '#ebe7b4',
  Z: '#b8b27a',
  q: '#2a1150',
  Q: '#08040f',
  x: '#e04fd6',
  X: '#8a1d86',
  i: '#dcc7ff',
};

const S: Record<string, string[]> = {
  ingot: ['........', '........', '...kkkkk', '..kwyyyk', '.kwyyyok', 'kyyyyook', 'kooooook', 'kkkkkkk.'],
  diamond: ['..kkkk..', '.kddhdk.', 'kdhdddDk', 'kDdddDDk', '.kDdDDk.', '..kDDk..', '...kk...', '........'],
  emerald: ['...kk...', '..keEk..', '.kehEEk.', '.keeeEk.', '.keeeEk.', '.kEeEEk.', '..kEEk..', '...kk...'],
  creeper: ['cccccccc', 'cCccccCc', 'ckkcckkc', 'ckkcckkc', 'ccckkccc', 'cckkkkcc', 'cckkkkcc', 'cckcckcc'],
  tnt: ['rrrrrrrr', 'RrRrRrRr', 'hhhhhhhh', 'hkhkkhkh', 'hhhhhhhh', 'rrrrrrrr', 'RrRrRrRr', 'rrrrrrrr'],
  chest: ['.kkkkkk.', 'kbbbbbbk', 'kbBbbBbk', 'kkkyykkk', 'kbbykbbk', 'kbbbbbbk', 'kBBBBBBk', '.kkkkkk.'],
  dice: ['kkkkkkkk', 'khhhhhhk', 'khkhhkhk', 'khhhhhhk', 'khhkhhhk', 'khkhhkhk', 'khhhhhhk', 'kkkkkkkk'],
  card: ['.kkkkkk.', 'khhhhhhk', 'khhkhhhk', 'khkkkhhk', 'kkkkkkhk', 'khhkhhhk', 'khhhhhhk', '.kkkkkk.'],
  heart: ['.kkkkkk.', 'khhhhhhk', 'khrhrhhk', 'krrrrrhk', 'khrrrhhk', 'khhrhhhk', 'khhhhhhk', '.kkkkkk.'],
  wheel: ['..kkkk..', '.kyrygk.', 'kgyryryk', 'kryykyrk', 'kyrkkgyk', 'kgyryryk', '.kyrygk.', '..kkkk..'],
  pig: ['pppppppp', 'pppppppp', 'pkhppkhp', 'pppppppp', 'ppPPPPpp', 'ppPkPkpp', 'ppPPPPpp', 'pppppppp'],
  horse: ['...bbk..', '..bbbbk.', '.bkbbbbk', 'bbbbbbbk', 'BBbbbbk.', '.BBkbbk.', '....bbk.', '....bbk.'],
  minecart: ['........', 'kgggggk.', 'kgGGGGgk', 'kgGGGGgk', 'kggggggk', '.kkkkkk.', '.kGk.kGk', '..k...k.'],
  boat: ['........', '........', 'b......b', 'bb....bb', 'bbbbbbbb', 'BBBBBBBB', '.BBBBBB.', 'uuuuuuuu'],
  fish: ['........', '...uu...', '..uuuu.u', '.uukuuuu', 'uuuuuuuu', '.uuuuu.u', '..uuu...', '........'],
  salmon: ['........', '...rr...', '..rrrr.r', '.rrkrrrr', 'rrRRrrrr', '.rRRrr.r', '..rrr...', '........'],
  puffer: ['..k.k.k.', '.kaaaak.', 'kaakaaak', 'kaaaaaak', 'kaaaaaak', 'kaafaaak', '.kaaaak.', '..k.k.k.'],
  pearl: ['..kkkk..', '.kEeeEk.', 'kEettEEk', 'kEtVVtEk', 'kEtVVtEk', 'kEEttEEk', '.kEEEEk.', '..kkkk..'],
  villager: ['.BBBBBB.', '.ssssss.', '.skssks.', '.sssSss.', '..sSSs..', '..ssss..', '.mmmmmm.', '.mmmmmm.'],
  sword: ['......hk', '.....hgk', '....hgk.', '.k.hgk..', '..kgk...', '..bk....', '.b.kk...', 'k.......'],
  pickaxe: ['.dddddd.', 'dDk..kDd', 'd..kk..d', '...bk...', '..bk....', '.bk.....', 'bk......', 'k.......'],
  block: ['cccccccc', 'cCcccCcc', 'bcbbcbbb', 'bbbBbbbb', 'bBbbbbBb', 'bbbbbBbb', 'bBbbbbbb', 'bbbbBbbb'],
  coin: ['..kkkk..', '.kyyyyk.', 'kywyyyok', 'kyyoyyok', 'kyyoyyok', 'kyyyyyok', '.kooook.', '..kkkk..'],
  fire: ['...f....', '..ff..f.', '..fyf.ff', '.ffyyff.', '.fyyyyf.', 'ffyhhyff', 'fyyhhyyf', 'nnnnnnnn'],
  egg: ['...kk...', '..kVVk..', '.kVvVVk.', '.kVVVvk.', 'kVvVVVVk', 'kVVVvVVk', '.kVVVVk.', '..kkkk..'],
  redstone: ['........', '..r..r..', '.rRr.rr.', '..rRRr..', '.rrRRr..', '..rr.rRr', '.r...rr.', '........'],
  lapis: ['........', '..ll....', '.lUlll..', '.lllUl..', '..lUlll.', '...lll..', '....l...', '........'],
  coal: ['........', '..GG.G..', '.GkGGkG.', '.GGkGGG.', '..GGkGG.', '.GkGGG..', '..GG....', '........'],
  debris: ['BnBBnBBn', 'nBkBBkBn', 'BBnnBBBB', 'BkBBnBkB', 'nBBkBBnB', 'BBnBBkBB', 'BkBBnBBn', 'nBBkBBBB'],
  netherrack: ['nnRnnnRn', 'nRnnRnnn', 'nnnRnnRn', 'RnnnnRnn', 'nnRnnnnR', 'nRnnRnnn', 'nnnnnRnn', 'RnnRnnnR'],
  zombie: ['CCCCCCCC', 'cCccCccc', 'ckkcckkc', 'cccccccc', 'ccCCCCcc', 'cCccccCc', 'cccccccc', 'uuuuuuuu'],
  skeleton: ['hhhhhhhh', 'hgghhhgh', 'hkkhhkkh', 'hhhhhhhh', 'hhhkkhhh', 'hkkkkkkh', 'hhhhhhhh', 'gggggggg'],
  spider: ['GGGGGGGG', 'GkGGGGkG', 'GrrGGrrG', 'GGGGGGGG', 'GrGrrGrG', 'GGGGGGGG', 'kGkGGkGk', 'k.k..k.k'],
  enderman: ['kkkkkkkk', 'kkkkkkkk', 'kvvkkvvk', 'kkkkkkkk', 'kkkkkkkk', 'kkkkkkkk', 'kkkkkkkk', 'kkkkkkkk'],
  golem: ['gggggggg', 'gGggggGg', 'gkkggkkg', 'ggggrggg', 'gggGGggg', 'ggggggGg', 'cgggggcg', 'gggggggg'],
  elytra: ['v......v', 'vv....vv', 'vVv..vVv', 'vVVvvVVv', '.vVVVVv.', '..vVVv..', '...vv...', '........'],
  rocket: ['...rr...', '..rhhr..', '..rhhr..', '..rrrr..', '..hhhh..', '..rrrr..', '..ffff..', '...ff...'],
  book: ['.kkkkkk.', 'kvvvvvhk', 'kvyvvvhk', 'kvvvvvhk', 'kvvyvvhk', 'kvvvvvhk', 'kVVVVVhk', '.kkkkkk.'],
  boot: ['..bbbb..', '..bBBb..', '..bBBb..', '..bBBb..', '..bBBbb.', '.bBBBBbb', 'bBBBBBBb', 'kkkkkkkk'],
  saddle: ['........', '..bbbb..', '.bBBBBb.', 'bBbbbbBb', 'bBBBBBBb', '.g....g.', '.g....g.', '........'],
  trident: ['t..t..t.', 't..t..t.', 'tttttt..', '...t....', '...t....', '...t....', '...t....', '...t....'],
  wheat: ['..a.a...', '.aaaaa..', '..aaa.a.', '.aaaaaa.', '...aa...', '...cc...', '...c....', '..cc....'],
  scratch: ['kkkkkkkk', 'kaggagak', 'kggaggak', 'kaggggyk', 'kgyggagk', 'kgggaygk', 'kaggggak', 'kkkkkkkk'],
  bingo: ['kkkkkkkk', 'khrhhrhk', 'khhhrhhk', 'krhhhhrk', 'khhyhhhk', 'khrhhhrk', 'khhhrhhk', 'kkkkkkkk'],
  keno: ['kkkkkkkk', 'kuhuhuhk', 'khuhuhuk', 'kuhyhuhk', 'khuhuhuk', 'kuhuhyhk', 'khuhuhuk', 'kkkkkkkk'],
  plinko: ['...y....', '..y.y...', '.y.y.y..', 'y.y.y.y.', '.y.y.y.y', '........', 'eeyyrree', 'kkkkkkkk'],
  tower: ['..dddd..', '..kkkk..', '.dddddd.', '.kkkkkk.', 'dddddddd', 'kkkkkkkk', 'dddddddd', 'kkkkkkkk'],
  rps: ['.kkkkk..', 'kssssk..', 'kssssskk', 'ksssssSk', 'ksssssSk', 'kSsssSk.', '.kSSSk..', '..kkk...'],
  crown: ['........', 'y..y..y.', 'yy.yy.yy', 'yyyyyyyy', 'yryyeyyy', 'yyyyyyyy', 'oooooooo', '........'],
  trophy: ['yyyyyyyy', 'yywyyyyy', '.yyyyyy.', '..yyyy..', '...yy...', '...yy...', '..oooo..', '.oooooo.'],
  logo: [
    '................',
    '.......i........',
    '.............h..',
    '.....kkkkkk.....',
    '...kkVvvvvVkk...',
    '..kVvvitttvvVk..',
    '.kVvvthQQDtvvVk.',
    'kVvvtDDQQDDtvvVk',
    'kVvvtDDQQDDtvvVk',
    '.kVvvtDQQDtvvVk.',
    '..kVvvttttvvVk..',
    '...kkVvvvvVkk...',
    '.....kkkkkk.....',
    '..i.............',
    '............v...',
    '................',
  ],
  eye: ['..kkkk..', '.kDttDk.', 'kDthtDDk', 'ktDQQtDk', 'ktDQQtDk', 'kDDttDDk', '.kDDDDk.', '..kkkk..'],
  voidcoin: ['..kkkk..', '.kyyyyk.', 'kywvvyok', 'kyvVVvok', 'kyvVVvok', 'kyyvvyok', '.kooook.', '..kkkk..'],
  rift: ['.VVVVVV.', 'VqQQiQqV', 'VQQQQQQV', 'VQiQQtQV', 'VQQQQQQV', 'VQQtQQiV', 'VqQQQQqV', '.VVVVVV.'],
  crystal: ['...ii...', '..ixxi..', '.ixXxxi.', '.ixxXxi.', '..ixxi..', '...ii...', '.GGGGGG.', 'GkGkGkGk'],
  shulker: ['vvvvvvvv', 'vvVvvVvv', 'VVVVVVVV', 'VaaaaaaV', 'VakaakaV', 'VVVVVVVV', 'vvvvvvvv', 'vVvvvvVv'],
  chorus: ['..vv....', '.vVhv...', '.vVVvvv.', '..vVvVhv', '.vvVVVVv', 'vhVVvVv.', '.vVVvv..', '..vv....'],
  obsidian: ['QVQQQVQQ', 'VQQVQQQV', 'QQVvVQQQ', 'QVQQQQVQ', 'QQQVQQQQ', 'VQQQQVvQ', 'QQVQQQQV', 'QVQQVQQQ'],
  endstone: ['zzZzzzzz', 'zzzzzZzz', 'zZzzzzzz', 'zzzzZzzz', 'zzzzzzzZ', 'zZzzzzzz', 'zzzzzZzz', 'zzZzzzzz'],
  dragon: ['kGkkkkGk', 'kkkkkkkk', 'kxxkkxxk', 'kkkkkkkk', 'GkkkkkkG', 'kkhkkhkk', 'kkkkkkkk', '.kkkkkk.'],
  voidstar: ['...ii...', '...hi...', 'iihhhhii', '.ihhhhi.', '..ihhi..', '.ii..ii.', '.i....i.', '........'],
  star: ['...yy...', '...yy...', 'yyyyyyyy', '.yyyyyy.', '..yyyy..', '.yy..yy.', '.y....y.', '........'],
  iron: [],
};
S.iron = S.ingot.map((row) => row.replace(/y/g, 'g').replace(/w/g, 'h').replace(/o/g, 'G'));
S.netherite = S.ingot.map((row) => row.replace(/y/g, 'G').replace(/w/g, 'g').replace(/o/g, 'k'));
S.copper = S.ingot.map((row) => row.replace(/y/g, 'f').replace(/w/g, 'a').replace(/o/g, 'b'));

export const SPRITES = S;
export type SpriteName = keyof typeof S;

/** Width and height (in pixels) of a sprite grid. */
export function spriteDims(name: string): { w: number; h: number } {
  const rows = S[name] ?? S.ingot;
  return { w: rows[0]?.length ?? 8, h: rows.length };
}

/** Build a crisp SVG path set for a sprite. */
export function spriteRects(name: string): { x: number; y: number; c: string }[] {
  const rows = S[name] ?? S.ingot;
  const out: { x: number; y: number; c: string }[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch !== '.' && PALETTE[ch]) out.push({ x, y, c: PALETTE[ch] });
    }
  });
  return out;
}

/** Deterministic pixel avatar generated from a username (no external service needed). */
export function avatarGrid(seed: string): string[][] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
  const skins = ['#e0b48a', '#c68c5a', '#8d5a3b', '#f1c9a5', '#6b4226'];
  const hairs = ['#3b2a1a', '#1b1b1b', '#d4a13a', '#a03a1a', '#6a6a6a', '#b57bff', '#3ee6d2'];
  const eyes = ['#4a86e8', '#2a7a3a', '#5a3a1a', '#7a4ab0', '#d946ef'];
  const skin = skins[Math.floor(rand() * skins.length)];
  const hair = hairs[Math.floor(rand() * hairs.length)];
  const eye = eyes[Math.floor(rand() * eyes.length)];
  const hairDepth = 1 + Math.floor(rand() * 2);
  const g: string[][] = [];
  for (let y = 0; y < 8; y++) {
    const row: string[] = [];
    for (let x = 0; x < 8; x++) {
      let c = skin;
      if (y < hairDepth || (y === hairDepth && (x === 0 || x === 7))) c = hair;
      if (y === 4 && (x === 1 || x === 5)) c = '#ffffff';
      if (y === 4 && (x === 2 || x === 6)) c = eye;
      if (y === 6 && x >= 3 && x <= 4) c = '#7a3a2a';
      if (rand() < 0.06 && y > hairDepth) c = shade(skin);
      row.push(c);
    }
    g.push(row);
  }
  return g;
}
function shade(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - 24);
  const gg = Math.max(0, ((n >> 8) & 255) - 24);
  const b = Math.max(0, (n & 255) - 24);
  return `#${((r << 16) | (gg << 8) | b).toString(16).padStart(6, '0')}`;
}
