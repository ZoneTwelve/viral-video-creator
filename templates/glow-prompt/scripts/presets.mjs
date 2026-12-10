// Brand presets. Each is a look (two grounds, an accent and its light, the fonts) plus the brand's own words (name,
// sign-off, placeholder, chips, model) and its real logo file (assets/brand/, from @lobehub/icons-static-svg 1.107.0;
// see assets/brand/SOURCES.txt). A colour logo is drawn exactly as the file is; a one-colour logo (`mono`) is tinted
// black on the light ground and white on the dark. A config picks a preset and may override any field.

export const MARKS = {
  gemini: { file: 'assets/brand/gemini-color.svg', mono: false },
  claude: { file: 'assets/brand/claude-color.svg', mono: false },
  openai: { file: 'assets/brand/openai.svg', mono: true },
  grok: { file: 'assets/brand/grok.svg', mono: true },
  bytedance: { file: 'assets/brand/bytedance-color.svg', mono: false },
  alibaba: { file: 'assets/brand/alibaba-color.svg', mono: false },
  // HappyWan's own mark (happywan.cn), one colour: white on the dark grounds, near-black on the light one.
  happywan: { file: 'assets/brand/happywan.svg', mono: true }
};

export const FONTS = {
  inter: { family: 'GP Inter', file: 'assets/fonts/Inter.ttf', weight: '100 900' },
  sourceserif: { family: 'GP Source Serif 4', file: 'assets/fonts/SourceSerif4-opsz.woff2', weight: '200 900' },
  jetbrains: { family: 'GP JetBrains Mono', file: 'assets/fonts/JetBrainsMono.ttf', weight: '100 800' },
  poppins: { family: 'GP Poppins', file: 'assets/fonts/Poppins-SemiBold.ttf', weight: '600', extra: [{ file: 'assets/fonts/Poppins-Regular.ttf', weight: '400' }] },
  nunito: { family: 'GP Nunito', file: 'assets/fonts/Nunito.ttf', weight: '200 1000' },
  // Geometric, single-storey a, round p and y: the closest open face to the HappyWan wordmark.
  outfit: { family: 'GP Outfit', file: 'assets/fonts/Outfit.ttf', weight: '100 900' }
};

// The look. Light ground: `paper` (edge `paperEdge`, centre `bloom`, dots `dot`: the brand's hue, about 10 levels
// under the paper at their centre; the opening's light: `openerRing`, a pale halo no darker than the paper, and
// `openerBloom`, the pastel bloom round the mark), the wordmark's `ink`, the light drawn
// on it (`lightGlow`). Dark ground: `night` at the edges falling to black, `nightTop` at the centre; its light: `glow`
// (the saturated colour every glow falls off from, composited additively), `core` (the hot centre), `pale` (rims and
// text bloom). Particles: `particles`. Interface: glass `surface`/`surface2`, its `line`, `text`, `muted`; the button
// and pills `accent` → `accent2` with `onAccent` text; the Analyzing wash `wash`; the card's back face `back` (`glass`
// for a light glass face instead of a glowing one). `halo`: a dark disc behind the mark in the closing ring (0–1; every
// preset leaves it off). `outroMark: 'mono'`: the dark-ground lockups use the one-colour mark in `text`, where the
// colour mark would sit on light of its own hue. `ringCore`: the closing ring's centre, when `core` would wash out a
// white mark. `ringMark`: a white one-colour mark's colour inside the closing ring's white light (a backlit silhouette
// that turns white as the light collapses). `textEdge`: a faint dark edge on the glowing wordmark. `bloomSize`: the outro bloom's size (white light
// stays tight, so it never turns into grey fog). The dark ground runs from `slate` (the lit top-left, a brand-tinted
// graphite) to `night` (the far corner, tinted, never black); `glowGain` (the particle scene's glow, the
// interface's spot and the outro bloom) and `washGain` (the Analyzing wash) scale the broad lights so each brand's
// peak has the luminance of Neon's (worked out in sRGB, where the light is added). `radius` scales the corners. A preset's `particle` may set the
// letter's `font`/`weight`, its edge softness `edge` (px of blur, default 3.5), `strays` (share of the dots), `drift`
// (flow amplitude, default 1) and a vertical offset `dy`. `restrained` is the look for style "restrained": the horizon's
// `rim` light, the three hues of the waiting light (`wash`: the brand's, a neighbour, a warm low one) and the colour of
// the button's icon (`icon`, the brand colour's one object in the interface).
export const PRESETS = {
  neon: {
    restrained: { rim: '#3D7BF7', wash: ['#2F6FF0', '#6E5BF5', '#C8A98C'], icon: '#2F7CF6' },
    name: 'Neon', signoff: 'Gemini Neon', placeholder: 'Ask Neon', model: 'Fast', mark: 'gemini',
    fonts: { display: 'inter', ui: 'inter' }, weights: { word: 500, greeting: 450, question: 480, signoff: 600 },
    chips: [{ label: 'Create image', icon: 'image' }, { label: 'Create music', icon: 'music' }, 'Help me learn', 'Boost my day', 'Write anything'],
    look: {
      paper: '#ECF0F7', paperEdge: '#E2E8F2', bloom: '#F4F6FB', dot: 'rgba(60,100,180,.1)', ink: '#0B1020', lightGlow: '#3D86F7', openerRing: '#B6D8FC', openerBloom: '#64B0FA',
      slate: '#0F1823', night: '#03060C', nightTop: '#06173A', glowGain: 1, washGain: 1, glow: '#2478FF', core: '#8CC0FF', pale: '#BFDBFF', particles: ['#E2F1FF', '#CFE8FF', '#A6D0FF', '#7FB8FF'],
      surface: 'rgba(10,20,40,.97)', surface2: 'rgba(6,13,28,.97)', line: 'rgba(160,200,255,.10)', text: '#F3F7FD', muted: 'rgba(214,226,245,.5)',
      accent: '#2F7CF6', accent2: '#5B9DFB', onAccent: '#FFFFFF', wash: '#1C6CFF', back: ['#7FB6FF', '#3E8CF8', '#2468E8', '#123E9E'], glass: false,
      docLine: '#2F7CF6', halo: 0, bloomSize: 1, radius: 1
    }
  },
  opus: {
    restrained: { rim: '#D97757', wash: ['#D97757', '#C99A4E', '#B7A48F'], icon: '#D97757' },
    name: 'Opus', signoff: 'Claude Opus', placeholder: 'Ask Opus', model: 'Opus', mark: 'claude',
    fonts: { display: 'sourceserif', ui: 'inter' }, weights: { word: 400, greeting: 400, question: 400, signoff: 450 },
    chips: [{ label: 'Write', icon: 'pen' }, { label: 'Learn', icon: 'book' }, { label: 'Code', icon: 'code' }, { label: 'Life stuff', icon: 'coffee' }, { label: "Claude's choice", icon: 'bulb' }],
    look: {
      paper: '#F5F3EC', paperEdge: '#E9E6DB', bloom: '#FAF9F5', dot: 'rgba(150,110,80,.1)', ink: '#191917', lightGlow: '#D97757', openerRing: '#FFE4D2', openerBloom: '#F8C3A4',
      slate: '#1A1714', night: '#080706', nightTop: '#141414', glowGain: 0.86, washGain: 0.89, glow: '#E8703F', core: '#FFC6A4', pale: '#FFE3D2', particles: ['#FFF1E6', '#FFD7BE', '#FFB48C', '#F08D60'],
      surface: 'rgba(30,30,29,.97)', surface2: 'rgba(22,22,21,.97)', line: 'rgba(250,249,245,.09)', text: '#FAF9F5', muted: 'rgba(250,249,245,.48)',
      accent: '#D97757', accent2: '#D97757', onAccent: '#FAF9F5', wash: '#D2643A', back: ['#FFC6A4', '#F0905F', '#D97757', '#8E3E22'], glass: false,
      docLine: '#D97757', halo: 0, outroMark: 'mono', textEdge: true, bloomSize: 1, streak: 0.85, radius: 1
    }
  },
  astra: {
    restrained: { rim: '#CFD8EA', wash: ['#93A7CC', '#A49ACB', '#C2B3A0'], icon: '#0D0D0D' },
    name: 'Astra', signoff: 'ChatGPT Astra', placeholder: 'Ask Astra', model: 'Auto', mark: 'openai',
    fonts: { display: 'inter', ui: 'inter' }, weights: { word: 500, greeting: 450, question: 500, signoff: 600 },
    chips: [{ label: 'Create image', icon: 'image' }, { label: 'Summarize text', icon: 'doc' }, { label: 'Brainstorm', icon: 'bulb' }, { label: 'Analyze data', icon: 'chart' }, { label: 'Surprise me', icon: 'spark' }],
    look: {
      paper: '#F9F9FA', paperEdge: '#F0F0F2', bloom: '#FFFFFF', dot: 'rgba(80,95,130,.09)', ink: '#000000', lightGlow: '#7C8494', openerRing: '#ECF2FC', openerBloom: '#F4F8FF',
      slate: '#111214', night: '#050607', nightTop: '#07080B', glowGain: 0.56, washGain: 0.59, glow: '#DCE6FF', core: '#F2F6FF', pale: '#FFFFFF', particles: ['#FFFFFF', '#F2F6FF', '#DCE6FF', '#C3D2F2'],
      surface: 'rgba(20,20,22,.97)', surface2: 'rgba(12,12,14,.97)', line: 'rgba(255,255,255,.1)', text: '#FFFFFF', muted: 'rgba(235,238,245,.48)',
      accent: '#FFFFFF', accent2: '#E9EDF5', onAccent: '#000000', wash: '#B9C8EE', back: ['#FFFFFF', '#E2E8F4', '#B4BFD4', '#6B7488'], glass: true,
      docLine: '#1A1A1E', halo: 0, ringMark: '#121216', textEdge: true, bloomSize: 0.72, streak: 0.4, radius: 1
    }
  },
  grok: {
    restrained: { rim: '#D6D6D6', wash: ['#8E8E8E', '#7D8693', '#B5A897'], icon: '#0D0D0D' },
    name: 'Grok', signoff: 'xAI Grok', placeholder: 'Ask Grok', model: 'Expert', mark: 'grok',
    fonts: { display: 'jetbrains', ui: 'inter' }, weights: { word: 500, greeting: 400, question: 450, signoff: 600 },
    // The monospace G reads as a 6 when it is drawn in points: the particle G is Inter Black with a tight edge, few
    // strays and a small drift, so its opening and crossbar stay readable.
    particle: { font: 'inter', weight: 900, edge: 1.2, strays: 0.05, drift: 0.45, dy: -70 },
    chips: [{ label: 'DeepSearch', icon: 'search' }, { label: 'Create images', icon: 'image' }, { label: 'Latest news', icon: 'news' }, { label: 'Think harder', icon: 'bolt' }, { label: 'Roast me', icon: 'flame' }],
    look: {
      paper: '#FAFAFA', paperEdge: '#F1F1F2', bloom: '#FFFFFF', dot: 'rgba(85,95,115,.088)', ink: '#000000', lightGlow: '#000000', openerRing: '#EEF1F8', openerBloom: '#F6F8FC',
      slate: '#111214', night: '#050607', nightTop: '#050505', glowGain: 0.53, washGain: 0.77, glow: '#F4F4F4', core: '#FFFFFF', pale: '#FFFFFF', particles: ['#FFFFFF', '#FFFFFF', '#EDEDED', '#D6D6D6'],
      surface: 'rgba(10,10,10,.98)', surface2: 'rgba(4,4,4,.98)', line: 'rgba(255,255,255,.2)', text: '#FFFFFF', muted: 'rgba(255,255,255,.45)',
      accent: '#FFFFFF', accent2: '#FFFFFF', onAccent: '#000000', wash: '#9A9A9A', back: ['#FFFFFF', '#E6E6E6', '#B0B0B0', '#5A5A5A'], glass: true,
      docLine: '#000000', halo: 0, ringMark: '#0E0E0E', textEdge: true, bloomSize: 0.62, streak: 0.38, radius: 0.3
    }
  },
  seedance: {
    restrained: { rim: '#14C8D0', wash: ['#00AEB8', '#3B78EE', '#B9A68F'], icon: '#00A3AE' },
    name: 'Seedance', signoff: 'ByteDance Seedance', placeholder: 'Ask Seedance', model: '15s · 16:9', mark: 'bytedance',
    fonts: { display: 'poppins', ui: 'inter' }, weights: { word: 400, greeting: 400, question: 400, signoff: 600 },
    chips: [{ label: 'Text to video', icon: 'video' }, { label: 'Image to video', icon: 'image' }, { label: 'Camera moves', icon: 'camera' }, { label: 'One take', icon: 'film' }, { label: 'Surprise me', icon: 'spark' }],
    look: {
      paper: '#ECF7F6', paperEdge: '#DAEEEC', bloom: '#F8FCFC', dot: 'rgba(20,130,135,.09)', ink: '#04201F', lightGlow: '#00B8C2', openerRing: '#D2F8F6', openerBloom: '#A8EAE8',
      slate: '#0E1A1B', night: '#030809', nightTop: '#032A2C', glowGain: 0.69, washGain: 0.76, glow: '#00C8D2', core: '#45D6D4', pale: '#C9FBF7', particles: ['#E6FFFD', '#B8F6F1', '#78E6DC', '#2FD3D8'],
      surface: 'rgba(6,24,26,.97)', surface2: 'rgba(3,15,17,.97)', line: 'rgba(170,250,245,.1)', text: '#F0FDFC', muted: 'rgba(200,245,242,.5)',
      accent: '#00B3BE', accent2: '#2CD5D2', onAccent: '#FFFFFF', wash: '#00A9B6', back: ['#9FF5EF', '#3AD8DA', '#00A9B6', '#055E6E'], glass: false,
      docLine: '#00B3BE', halo: 0, ringCore: '#0B8E98', outroMark: 'mono', textEdge: true, bloomSize: 1, streak: 0.6, radius: 1
    }
  },
  happywan: {
    restrained: { rim: '#8E55FF', wash: ['#7C3AED', '#B84BD6', '#C3A68A'], icon: '#7C3AED' },
    name: 'HappyWan', signoff: 'Alibaba HappyWan', placeholder: 'Ask HappyWan', model: '720P', mark: 'happywan',
    fonts: { display: 'outfit', ui: 'inter' }, weights: { word: 460, greeting: 460, question: 460, signoff: 560 },
    chips: [{ label: 'Text to video', icon: 'video' }, { label: 'Image to video', icon: 'image' }, { label: 'Outfit swap', icon: 'shirt' }, { label: 'Add motion', icon: 'bolt' }, { label: 'Surprise me', icon: 'spark' }],
    look: {
      paper: '#F4F0FD', paperEdge: '#E7E0F9', bloom: '#FBF9FF', dot: 'rgba(110,70,200,.11)', ink: '#170A33', lightGlow: '#8B5CF6', openerRing: '#F6ECFF', openerBloom: '#D6C2FF',
      slate: '#17121E', night: '#07050A', nightTop: '#1A0940', glowGain: 1, washGain: 1, glow: '#8E4DFF', core: '#B58CFA', pale: '#EBDDFF', particles: ['#F6EDFF', '#E2CCFF', '#C6A2FF', '#A774FF'],
      surface: 'rgba(22,14,40,.97)', surface2: 'rgba(14,9,28,.97)', line: 'rgba(225,205,255,.1)', text: '#FAF7FF', muted: 'rgba(230,220,255,.5)',
      accent: '#7C3AED', accent2: '#B65CF0', onAccent: '#FFFFFF', wash: '#6E2BEA', back: ['#E2C8FF', '#A974FA', '#7C3AED', '#3E1491'], glass: false,
      docLine: '#7C3AED', halo: 0, textEdge: true, bloomSize: 1, streak: 0.62, radius: 1
    }
  }
};
