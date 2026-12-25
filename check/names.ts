// The 30 shoes of test 2 as a shop would write their names. The records have them as the customs rulings do, with numbers of styles and colors.
export const NAMES: Record<string, string> = {
  N326863b: "Diesel S-Racer LC", N318926e: "Veja Condor 2", N318926d: "Veja Marlin LT", N309765b: "Melissa Kick Off", N275798a: "Salomon XA Pro 3D CSWP",
  N309877c: "Melissa Be + Hello Kitty", N341987a: "Eastland Beacon", N326863a: "Diesel S-Serendipity Sport", N266300c: "People Footwear Phillips High", N341161a: "Sam Edelman Nash",
  N309879b: "Melissa VWA + Brighton Sneaker", N319182b: "Rockport SCI7729", N309881d: "Melissa Glow Ad", N333130a: "Crocs On the Clock Sneaker", N304834b: "Nfinity Flyte",
  N304834a: "Nfinity Beast Mid Top", N274418a: "People Footwear The Phillips", N327208a: "HOKA Anacapa Low GTX", N330553a: "Butora Mousai", N281154a: "Skechers 64943",
  N322579d: "Butora Advance", N320252a: "L.L.Bean Eco Bay Knit Sneaker", N322578a: "Butora Mantra", N322579b: "Butora Altura", N283764b: "Salewa Firetail 3",
  N283764a: "Salewa Ultra Train", N333210a: "L.L.Bean Everywhere Explorer Shoe", N340597a: "Adidas Gazelle Indoor", N340597b: "Adidas Gazelle Bold", N340597c: "Adidas Samba OG",
};
/** The records name the company that asked customs. HMH only distributed these shoes, and their brand is Butora. */
export const brandOf = (name: string): string => (name === "HMH" ? "Butora" : name);
