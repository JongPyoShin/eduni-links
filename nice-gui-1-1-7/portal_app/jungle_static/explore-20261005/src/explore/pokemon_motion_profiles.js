const speciesByGait = {
  planted: '1 2 3 9 75 76 154 221 246 247 248 260 304 305 306 387 388 389 473',
  'quadruped-trot': '37 38 58 59 133 134 135 136 152 153 155 156 179 196 197 220 228 229 258 470 471 700',
  'biped-step': '4 5 7 8 63 64 65 66 67 68 157 158 159 160 180 181 194 195 252 253 254 256 257 259 280 281 282 390 391 392 394 395 475',
  'two-foot-hop': '25 26 172 175 255 393',
  'serpent-undulation': '130 147 148 350',
  'fish-flop': '129 349',
  'flapping-bird': '6 149 176 198 333 334 430 468',
  'ghost-float': '74 92 93 94',
};

const profiles = new Map();
for (const [gait, ids] of Object.entries(speciesByGait)) {
  for (const id of ids.split(' ')) profiles.set(id, Object.freeze({ speciesId: id, gait }));
}

export function pokemonMotionProfile(speciesId) {
  return profiles.get(String(speciesId)) ?? { speciesId: String(speciesId), gait: 'steady' };
}

// Local offsets, in world units and radians. Each cycle has a different contact
// pattern: grounded double steps, airborne hops, fish kicks, or continuous drift.
export function pokemonMotionPose(profile, seconds, activity = 1, reduced = false) {
  const pose = { bob: 0, sway: 0, roll: 0, pitch: 0, stride: 0, fin: 0 };
  if (reduced) return pose;
  const move = Math.max(0, Math.min(1, activity));
  const idle = 1 - move;
  const t = seconds + Number(profile.speciesId || 0) * .031;
  const cycle = period => (t / period % 1 + 1) % 1;
  const wave = period => Math.sin(cycle(period) * Math.PI * 2);
  if (profile.speciesId === '7') {
    const step = wave(.82) * move;
    const leftLift = Math.max(0, step);
    const rightLift = Math.max(0, -step);
    const tail = (.045 + .07 * move) * wave(1.35);
    pose.squirtle = {
      LThigh: .18 * step, RThigh: -.18 * step,
      LLeg: .24 * leftLift, RLeg: .24 * rightLift,
      LFoot: -.12 * leftLift, RFoot: -.12 * rightLift,
      LArm: -.025 * step, RArm: .025 * step,
      Tail1: tail, Tail2: .7 * tail, Tail3: .4 * tail,
    };
    pose.bob = .018 * Math.abs(step);
    pose.roll = .045 * step;
    pose.sway = .018 * step;
    return pose;
  }
  switch (profile.gait) {
    case 'planted': {
      const step = wave(1.55);
      pose.roll = .074 * step * move;
      pose.sway = .055 * step * move;
      pose.pitch = .036 * Math.abs(step) * move + .024 * wave(3.1) * idle;
      pose.stride = .23 * step * move;
      break;
    }
    case 'quadruped-trot': {
      const step = wave(.62);
      pose.bob = .065 * step * step * move;
      pose.pitch = .09 * step * move + .035 * wave(2.1) * idle;
      pose.stride = .38 * step * move;
      pose.fin = .13 * wave(1.8);
      break;
    }
    case 'two-foot-hop': {
      const flight = Math.max(0, (cycle(.83) - .38) / .62);
      const arc = 4 * flight * (1 - flight);
      pose.bob = .23 * arc * move;
      pose.pitch = (.12 * wave(.83) - .08 * arc) * move + .03 * wave(1.8) * idle;
      pose.stride = -.34 * arc * move;
      break;
    }
    case 'serpent-undulation':
      pose.sway = (.026 + .115 * move) * wave(1.5);
      pose.roll = (.035 + .09 * move) * wave(1.5);
      pose.fin = (.12 + .34 * move) * wave(1.35);
      break;
    case 'fish-flop': {
      const kick = Math.max(0, wave(.92));
      pose.roll = (.08 + .31 * move) * wave(.92);
      pose.bob = (.018 + .11 * move) * kick * kick;
      pose.fin = (.17 + .36 * move) * wave(.46);
      break;
    }
    case 'flapping-bird':
      pose.fin = (.15 + .53 * move) * wave(.54);
      pose.bob = (.024 + .075 * move) * wave(1.08);
      pose.roll = (.015 + .085 * move) * wave(2.3);
      pose.pitch = -.065 * move;
      break;
    case 'ghost-float':
      pose.bob = (.095 + .055 * move) * wave(2.8);
      pose.sway = (.07 + .075 * move) * wave(3.9);
      pose.roll = .085 * wave(3.9);
      break;
    default: {
      const step = wave(.95);
      pose.roll = .065 * step * move;
      pose.bob = .045 * Math.abs(step) * move;
      pose.stride = .34 * step * move;
      pose.pitch = .022 * wave(2.65) * idle;
    }
  }
  return pose;
}
