// The vehicles you can drive. Everything that depends on the vehicle (its size, wheels,
// weight, engine, gearbox, steering, where the driver's eyes are, how far back the chase
// camera sits, where the headlamp beams come from) is read from here, so each one feels and
// fits like itself. Local frame as in the models: forward = -Z, right = +X, up = +Y, origin
// on the ground midway between the axles.
//
// Figures are typical of the class on Indian roads (generic: no particular make):
//   car     a compact petrol sedan, front-wheel drive
//   suv     a mid-size diesel SUV, front-wheel drive, taller and heavier
//   pickup  a diesel double-cab pickup, rear-wheel drive, long and heavy
//   bike    a 150 cc commuter motorcycle with its rider

const G = 9.81;
const bell = (peak, at, width, min) => (rpm) => Math.max(min, peak * (1 - ((rpm - at) / width) ** 2 * 0.8));

export const VEHICLES = {
  car: {
    id: 'car', label: 'Car',
    length: 4.3, width: 1.78, height: 1.5, wheelbase: 2.6, track: 1.52, wheelR: 0.32,
    eye: [0.37, 1.14, 0.32],
    mass: 1250, iz: 1900, a: 1.12, hcg: 0.55, cf: 72000, cr: 82000,
    gears: [3.55, 1.95, 1.32, 1.02, 0.84, 0.71], reverse: 3.3, final: 4.07, eff: 0.88,
    idle: 850, redline: 6200, torque: bell(115, 4000, 3600, 55), drag: 0.5 * 1.2 * 0.32 * 2.1,
    drive: 'front', maxSteer: 0.6, brakeG: 1.05,
    chase: { back: 6.4, up: 2.35, lookUp: 1.1 },
    beams: [[-0.58, 0.61, -2.15], [0.58, 0.61, -2.15]],
  },
  suv: {
    id: 'suv', label: 'SUV',
    length: 4.45, width: 1.84, height: 1.76, wheelbase: 2.7, track: 1.58, wheelR: 0.36,
    eye: [0.37, 1.36, 0.28],
    mass: 1650, iz: 2800, a: 1.2, hcg: 0.7, cf: 82000, cr: 90000,
    gears: [4.4, 2.5, 1.55, 1.12, 0.86, 0.7], reverse: 3.9, final: 3.7, eff: 0.87,
    idle: 800, redline: 4600, torque: bell(250, 2100, 2400, 120), drag: 0.5 * 1.2 * 0.38 * 2.6,
    drive: 'front', maxSteer: 0.57, brakeG: 1.0,
    chase: { back: 7.0, up: 2.7, lookUp: 1.3 },
    beams: [[-0.57, 0.86, -2.15], [0.57, 0.86, -2.15]],
  },
  pickup: {
    id: 'pickup', label: 'Pickup truck',
    length: 5.25, width: 1.86, height: 1.82, wheelbase: 3.08, track: 1.6, wheelR: 0.38,
    eye: [0.37, 1.38, 0.12],
    mass: 1900, iz: 3700, a: 1.42, hcg: 0.78, cf: 80000, cr: 86000,
    gears: [4.3, 2.45, 1.5, 1.0, 0.8], reverse: 3.9, final: 3.9, eff: 0.86,
    idle: 750, redline: 4200, torque: bell(280, 1900, 2200, 130), drag: 0.5 * 1.2 * 0.42 * 2.8,
    drive: 'rear', maxSteer: 0.55, brakeG: 0.95,
    chase: { back: 7.8, up: 2.85, lookUp: 1.35 },
    beams: [[-0.62, 0.89, -2.6], [0.62, 0.89, -2.6]],
  },
  bike: {
    id: 'bike', label: 'Motorbike', bike: true,
    collideScale: 0.85, // its collision outline 15% slimmer than the bike: room to pass between things
    length: 2.05, width: 0.78, height: 1.15, wheelbase: 1.32, track: 0, wheelR: 0.31,
    eye: [0, 1.66, -0.02], // (in the rider's helmet)
    mass: 230, iz: 48, a: 0.64, hcg: 0.68, cf: 11000, cr: 13000,
    gears: [2.95, 1.85, 1.38, 1.12, 0.94], reverse: 2.95, reverseMax: 1.6, final: 8.6, eff: 0.9, // (reversing: the rider paddles it back)
    idle: 1300, redline: 9500, torque: bell(13.5, 6500, 5200, 6), drag: 0.5 * 1.2 * 0.75 * 0.68,
    drive: 'rear', maxSteer: 0.45, brakeG: 0.9,
    chase: { back: 4.6, up: 1.9, lookUp: 1.0 },
    cockpitPitch: -0.2, // the rider looks down over the handlebar and the speedometer
    beams: [[0, 0.93, -0.75]],
  },
};
export const VEHICLE_IDS = Object.keys(VEHICLES);
export const specOf = (id) => VEHICLES[id] || VEHICLES.car;
export { G };
