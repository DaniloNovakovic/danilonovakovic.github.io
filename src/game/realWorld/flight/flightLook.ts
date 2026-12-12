import type { InkLook } from '../inkPass';

/**
 * EXPLORATION (#274): three takes on ink on black, picked with localStorage `flightInk` = `pen`,
 * `neon` or `woodcut` for mood frames. Only one survives.
 */
interface Take {
  ink: number;
  pass: InkLook;
  /** Line boil, reseeds a second (0: none). */
  boil: number;
  colours: {
    space: number;
    hull: number;
    wing: number;
    canopy: number;
    engine: number;
    drone: number;
    droneDark: number;
    lens: number;
    shot: number;
    bolt: number;
    spike: number;
    saucer: number;
    saucerDark: number;
    saucerLight: number;
    saucerLightOut: number;
    chitin: number;
    eye: number;
    star: number;
    flash: number;
    bubbleRim: number;
  };
  hud: { font: string; box: string; text: string; heat: { cool: string; warm: string; hot: string }; bar: string };
}

const TAKES: Record<string, Take> = {
  pen: {
    ink: 0xf1ead8,
    pass: {
      tone: 'hatch',
      line: 2.1,
      wobble: 1.6,
      paper: 0x0a090d,
      spacing: 4.5,
      levels: [0.035, 0.16, 0.62],
      spot: 0.28,
      grain: 0.012
    },
    boil: 6,
    colours: {
      space: 0x000000,
      hull: 0xffffff,
      wing: 0xc8c8c8,
      canopy: 0x444444,
      engine: 0xffffff,
      drone: 0x8c8c8c,
      droneDark: 0x2c2c2c,
      lens: 0xff3b30,
      shot: 0xfff6e0,
      bolt: 0xff6fae,
      spike: 0xff5a1f,
      saucer: 0x9a9a9a,
      saucerDark: 0x262626,
      saucerLight: 0xffffff,
      saucerLightOut: 0x111111,
      chitin: 0x555555,
      eye: 0xff4f8b,
      star: 0xf1ead8,
      flash: 0xffffff,
      bubbleRim: 0xf1ead8
    },
    hud: {
      font: 'var(--font-ui)',
      box: 'border-2 border-[#f1ead8] bg-black',
      text: '#f1ead8',
      heat: { cool: '#f1ead8', warm: '#ffb067', hot: '#ff5a1f' },
      bar: 'border-2 border-[#f1ead8] bg-black'
    }
  },
  neon: {
    ink: 0xe8f4ff,
    pass: { tone: 'glow', line: 1.6, wobble: 0.5, paper: 0x000000, spot: 2, halo: 0.45 },
    boil: 0,
    colours: {
      space: 0x020308,
      hull: 0x0d3440,
      wing: 0x0a2830,
      canopy: 0x123f4c,
      engine: 0x7fe8ff,
      drone: 0x2c1a3a,
      droneDark: 0x1a1024,
      lens: 0xff3b30,
      shot: 0x9ff4ff,
      bolt: 0xff6fae,
      spike: 0xff8a1f,
      saucer: 0x3a1430,
      saucerDark: 0x24091d,
      saucerLight: 0xb6ffda,
      saucerLightOut: 0x0b0b0b,
      chitin: 0x2a1030,
      eye: 0xff4f8b,
      star: 0x8fa0c8,
      flash: 0xffffff,
      bubbleRim: 0xb6ffda
    },
    hud: {
      font: 'ui-monospace, monospace',
      box: 'border border-[#7fe8ff] bg-black/60 shadow-[0_0_8px_#7fe8ff]',
      text: '#bff6ff',
      heat: { cool: '#7fe8ff', warm: '#ffb067', hot: '#ff3b30' },
      bar: 'border border-[#7fe8ff] bg-black/60 shadow-[0_0_6px_#7fe8ff]'
    }
  },
  woodcut: {
    ink: 0xf4efe2,
    pass: {
      tone: 'gouge',
      line: 3.2,
      wobble: 0.6,
      paper: 0x000000,
      spacing: 5,
      levels: [0.02, 0.2, 0.7],
      spot: 0.3,
      grain: 0.01
    },
    boil: 3,
    colours: {
      space: 0x000000,
      hull: 0xffffff,
      wing: 0xbdbdbd,
      canopy: 0x111111,
      engine: 0xffffff,
      drone: 0x6c6c6c,
      droneDark: 0x111111,
      lens: 0xe5322d,
      shot: 0xffffff,
      bolt: 0xe5322d,
      spike: 0xe5322d,
      saucer: 0x9a9a9a,
      saucerDark: 0x161616,
      saucerLight: 0xffffff,
      saucerLightOut: 0x000000,
      chitin: 0x333333,
      eye: 0xe5322d,
      star: 0xf4efe2,
      flash: 0xffffff,
      bubbleRim: 0xf4efe2
    },
    hud: {
      font: 'Impact, "Arial Black", sans-serif',
      box: 'border-4 border-[#f4efe2] bg-black uppercase tracking-wider',
      text: '#f4efe2',
      heat: { cool: '#f4efe2', warm: '#f4efe2', hot: '#e5322d' },
      bar: 'border-4 border-[#f4efe2] bg-black'
    }
  }
};

const pick = typeof localStorage === 'undefined' ? null : localStorage.getItem('flightInk');
export const FLIGHT_LOOK: Take = TAKES[pick ?? 'pen'] ?? TAKES.pen;
