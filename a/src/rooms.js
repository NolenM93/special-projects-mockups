import { ROOMS } from "../../shared/js/catalog.js";

export const WORLD_WIDTH_PORTRAIT = 8.6;
export const WORLD_WIDTH_LANDSCAPE = 14.8;
export const DECK_Y = 1.18;

const WALLS = {
  theming: { wall: "wall_theming.jpg", frame: "frame_theming.jpg", side: "tex_gold.jpg" },
  plaster: { wall: "wall_mural.jpg", frame: "frame_mural.jpg", side: "tex_venetian.jpg" },
  restoration: { wall: "wall_restoration.jpg", frame: "wall_framing.jpg", side: "wall_framing.jpg" },
  residential: { wall: "wall_residential.jpg", frame: "frame_residential.jpg", side: "tex_mica.jpg" },
  textures: { wall: "tex_turquoise.jpg", frame: "tex_marble.jpg", side: "tex_blue.jpg" },
};

const BLURBS = {
  theming:
    "Framing, insulation, Level 5 drywall, decorative stucco, and acoustic work for restaurants and showrooms. Recent theming includes Pier 22 in Bradenton, Michael's on East, Oceanview 300 in Clearwater, and South Beach Bar and Grill in Boca Grande.",
  plaster:
    "Ornamental plastering and murals, including the Evolution mural and a St. Petersburg residence. I now create walls that don't just stand. They speak.",
  restoration:
    "Historical restoration at People's Bank and the F.W. Woolworth building in Clearwater. Level 5 drywall, metal framing, coffered ceilings, and ornamental plaster.",
  residential:
    "Luxury residential and condo public spaces on Florida's west coast, including mica-infused plaster lobbies, Longboat Key, and Beachplace 502.",
  textures:
    "Polished Italian Venetian plaster, lime plaster, mica-infused stone plaster, liquid marble, gold and silver metallics.",
};

const CHIP = {
  theming: "#1e5a66",
  plaster: "#c4a35a",
  restoration: "#6e5420",
  residential: "#3a7f88",
  textures: "#2f6f78",
};

export function pavilionList() {
  const n = ROOMS.length;
  return ROOMS.map((room, i) => {
    const angle = (i * (Math.PI * 2)) / n;
    return {
      ...room,
      angle,
      radius: 3.55,
      color: CHIP[room.id],
      walls: WALLS[room.id],
      blurb: BLURBS[room.id],
    };
  });
}
