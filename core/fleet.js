/**
 * Everything without a car's body. `build` picks the workshop (rail.js, carts.js, bus.js or machines.js), `shape` the drawing in it.
 * Metres. Rail vehicles stand on standard gauge, y = 0 is the top of the rail. Only the options listed here can be changed.
 */
const T = (label, group, home, build, shape, more) => ({ label, group, home, build, shape, ...more });
const REDS = ['#9c1f1d', '#2d5a3d', '#24476e', '#c08a1e', '#5a3a2a', '#4a4f53'];
const WAGON = ['#6b3524', '#4e5456', '#34523e', '#7d6a4a', '#2e3f52', '#8a3a24'];
export const FLEET = {
  tram: T('City tram', 'Rail', '70s', 'rail', 'tram', { length: 13.5, width: 2.4, height: 3.05, wheelRadius: 0.33, windows: 7, current: 'pantograph', under: 'boxes', paints: ['#a3211f', '#c6a21c', '#2f6b4a', '#275a8c', '#c25a1c', '#4a4f53'], paint2: '#e8e0c6' }),
  oldtram: T('Old tram', 'Rail', '60s', 'rail', 'oldtram', { length: 9.6, width: 2.16, height: 3.2, wheelRadius: 0.4, windows: 5, current: 'pole', under: 'boxes', paints: ['#8c1f1c', '#2d5a3d', '#24476e', '#b98a22', '#5a3a2a', '#e2dcc8'], paint2: '#e8dfc4' }),
  railbus: T('Railbus', 'Rail', '60s', 'rail', 'railbus', { length: 12.4, width: 2.8, height: 3.35, wheelRadius: 0.44, windows: 6, under: 'tanks', paints: REDS, paint2: '#e8dfc4' }),
  coach: T('Passenger coach', 'Rail', '70s', 'rail', 'coach', { length: 20.5, width: 2.86, height: 4.0, wheelRadius: 0.46, windows: 10, under: 'tanks', paints: ['#3c4a34', '#24476e', '#7a2320', '#5a3a2a', '#2d5a3d', '#4a4f53'], paint2: '#3c4a34' }),
  electric: T('Electric locomotive', 'Rail', '70s', 'rail', 'electric', { length: 15.9, width: 2.95, height: 3.95, wheelRadius: 0.62, current: 'pantograph', under: 'boxes', paints: ['#2f5d46', '#9c1f1d', '#24476e', '#b5561f', '#5a3a2a', '#4a4f53'], paint2: '#d6a622' }),
  diesel: T('Diesel locomotive', 'Rail', '70s', 'rail', 'diesel', { length: 14.2, width: 2.9, height: 4.15, wheelRadius: 0.55, under: 'tanks', paints: ['#b5561f', '#2f5d46', '#24476e', '#9c1f1d', '#c79a2e', '#4a4f53'], paint2: '#d9b23a' }),
  steam: T('Steam tank engine', 'Rail', '60s', 'rail', 'steam', { length: 9.6, width: 2.95, height: 4.1, wheelRadius: 0.62, paints: ['#18191a', '#1f3d2b', '#1c2f4a', '#5c1717', '#2b2d2f', '#3a4a30'], paint2: '#a3211f' }),
  boxcar: T('Boxcar', 'Rail', '60s', 'rail', 'boxcar', { length: 10.8, width: 2.75, height: 3.8, wheelRadius: 0.48, under: 'none', paints: WAGON, paint2: '#d9d4c4' }),
  gondola: T('Open wagon', 'Rail', '70s', 'rail', 'gondola', { length: 13.0, width: 2.9, height: 2.75, wheelRadius: 0.46, cargo: 'coal', under: 'none', paints: WAGON, paint2: '#d9d4c4' }),
  hopper: T('Hopper wagon', 'Rail', '70s', 'rail', 'hopper', { length: 11.6, width: 2.9, height: 3.5, wheelRadius: 0.46, cargo: 'gravel', under: 'none', paints: ['#4e5456', ...WAGON], paint2: '#d9d4c4' }),
  tankcar: T('Tank wagon', 'Rail', '70s', 'rail', 'tankcar', { length: 12.2, width: 2.7, height: 3.95, wheelRadius: 0.46, under: 'none', paints: ['#26282a', '#8b9196', '#a3211f', '#d9d4c4', '#c79a2e', '#34523e'], paint2: '#d0791a' }),
  flatcar: T('Flat wagon', 'Rail', '80s', 'rail', 'flatcar', { length: 14.4, width: 2.7, height: 1.26, wheelRadius: 0.46, cargo: 'container', under: 'none', paints: WAGON, paint2: '#d9d4c4' }),
  handcar: T('Handcar', 'Rail', '60s', 'rail', 'handcar', { length: 2.3, width: 1.75, height: 1.55, wheelRadius: 0.25, paints: ['#c79a2e', '#9c1f1d', '#34523e', '#4e5456', '#24476e', '#6b3524'], paint2: '#d9d4c4' }),
  minecart: T('Mine cart', 'Rail', '60s', 'rail', 'minecart', { length: 1.75, width: 1.02, height: 1.2, wheelRadius: 0.17, cargo: 'coal', paints: ['#54514c', '#6b3524', '#7a5a2a', '#3d4346', '#34523e', '#8a3a24'], paint2: '#d9d4c4' }),
  wheelbarrow: T('Wheelbarrow', 'Carts', '80s', 'cart', 'wheelbarrow', { length: 1.45, width: 0.66, height: 0.68, wheelRadius: 0.19, cargo: 'sand', paints: ['#2f6b4a', '#c25a1c', '#275a8c', '#8f1d1f', '#c79a2e', '#8b9196'] }),
  handcart: T('Hand cart', 'Carts', '60s', 'cart', 'handcart', { length: 2.6, width: 1.3, height: 1.1, wheelRadius: 0.42, cargo: 'crates', paints: ['#7d5a34', '#2d5a3d', '#24476e', '#8c1f1c', '#b98a22', '#4e5456'] }),
  horsecart: T('Horse cart', 'Carts', '60s', 'cart', 'horsecart', { length: 4.6, width: 1.75, height: 1.5, wheelRadius: 0.62, cargo: 'barrels', paints: ['#7d5a34', '#2d5a3d', '#8c1f1c', '#24476e', '#b98a22', '#4e5456'] }),
  haywagon: T('Hay wagon', 'Carts', '60s', 'cart', 'haywagon', { length: 5.8, width: 2.05, height: 1.95, wheelRadius: 0.52, cargo: 'hay', paints: ['#7d5a34', '#2d5a3d', '#8c1f1c', '#24476e', '#b98a22', '#4e5456'] }),
  farmtrailer: T('Farm trailer', 'Carts', '80s', 'cart', 'farmtrailer', { length: 5.2, width: 2.1, height: 1.7, wheelRadius: 0.42, cargo: 'gravel', paints: ['#a63a1f', '#2f6b4a', '#275a8c', '#c79a2e', '#8b9196', '#5b6b4d'] }),
  trolley: T('Shopping trolley', 'Carts', '90s', 'cart', 'trolley', { length: 0.98, width: 0.56, height: 1.02, wheelRadius: 0.062, cargo: 'none', paints: ['#c0281f', '#275a8c', '#2f8a4a', '#d8a516', '#d0791a', '#4a4d50'] }),
  citybus: T('City bus', 'Buses', '80s', 'bus', 'city', { length: 11.0, width: 2.5, height: 3.06, wheelbase: 5.4, frontOverhang: 2.5, clearance: 0.36, wheelRadius: 0.48, windows: 6, paints: ['#a8231f', '#d9a514', '#2f6b4a', '#275a8c', '#c25a1c', '#4a4f53'], paint2: '#e8dfc4' }),
  bendybus: T('Articulated bus', 'Buses', '80s', 'bus', 'city', { bendy: true, length: 16.5, width: 2.5, height: 3.06, wheelbase: 5.4, frontOverhang: 2.5, clearance: 0.36, wheelRadius: 0.48, windows: 6, paints: ['#a8231f', '#d9a514', '#2f6b4a', '#275a8c', '#c25a1c', '#4a4f53'], paint2: '#e8dfc4' }),
  excavator: T('Excavator', 'Construction', '80s', 'machine', 'excavator', { length: 8.6, width: 2.8, height: 3.0, wheelbase: 3.4, clearance: 0.45, wheelRadius: 0.42, shoe: 0.6, arm: 2.75, bucket: 1.15, paints: ['#d99a16', '#c25a1c', '#d8c21a', '#a8231f', '#2f6b4a', '#8b9196'], paint2: '#2f3234' }),
  dozer: T('Bulldozer', 'Construction', '80s', 'machine', 'dozer', { length: 5.4, width: 2.5, height: 3.1, wheelbase: 2.6, clearance: 0.42, wheelRadius: 0.45, shoe: 0.54, blade: 3.3, paints: ['#d6a11a', '#c25a1c', '#d8c21a', '#a8231f', '#2f6b4a', '#8b9196'], paint2: '#2f3234' }),
  loader: T('Wheel loader', 'Construction', '80s', 'machine', 'loader', { length: 7.2, width: 2.5, height: 3.3, wheelbase: 2.95, clearance: 0.46, wheelRadius: 0.74, bucket: 2.6, paints: ['#d99a16', '#c25a1c', '#d8c21a', '#a8231f', '#2f6b4a', '#8b9196'], paint2: '#2f3234' }),
  steamroller: T('Steamroller', 'Construction', '40s', 'machine', 'steamroller', { length: 5.0, width: 2.1, height: 3.15, wheelbase: 2.9, wheelRadius: 0.8, frame: 'paint2', paints: ['#2d5a3d', '#1f2224', '#5c1717', '#24476e', '#6b3524', '#4a4f53'], paint2: '#9c1f1d' }),
  crane: T('Crawler crane', 'Construction', '80s', 'machine', 'crane', { length: 9.8, width: 3.2, height: 3.1, wheelbase: 3.8, clearance: 0.48, wheelRadius: 0.44, shoe: 0.66, paints: ['#a8231f', '#d99a16', '#275a8c', '#c25a1c', '#2f6b4a', '#8b9196'], paint2: '#2f3234' }),
  forklift: T('Forklift', 'Construction', '80s', 'machine', 'forklift', { length: 3.4, width: 1.15, height: 2.1, wheelbase: 1.45, clearance: 0.12, wheelRadius: 0.32, mast: 2.1, cargo: 'crates', paints: ['#c25a1c', '#d99a16', '#a8231f', '#2f6b4a', '#275a8c', '#8b9196'], paint2: '#26292b' }),
};
