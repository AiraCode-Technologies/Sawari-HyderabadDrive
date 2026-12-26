// Famous city drives (`city` picks which city's list shows them). Each route is the cheapest legal path through its
// waypoints [lat, lon, onRoad?, heading?]. `onRoad` pins a waypoint to roads with
// that name; `heading` (degrees from north) picks the carriageway of a divided road;
// roads matching `prefer` are made cheaper so the route sticks to its namesake. `areas` are
// extra lines [[lat, lon], ...] whose surroundings are downloaded and built like the route's.
// Waypoint order follows the legal one-way direction of each road in OSM.
import { TOUR, elevation as townElevation } from './practice-town.mjs';

export const ROUTES = [
  {
    id: 'tank-bund',
    city: 'hyderabad',
    name: 'Tank Bund Road',
    area: 'Hussain Sagar',
    blurb: 'The classic drive along the east bank of Hussain Sagar, past the lake and its row of statues.',
    difficulty: 'Easy',
    waypoints: [[17.4214, 78.4845, /^Tank Bund Road$/], [17.4090, 78.4756, /^Tank Bund Road$/]],
    prefer: /^Tank Bund Road$/i,
  },
  {
    id: 'necklace-road',
    city: 'hyderabad',
    name: 'Necklace Road',
    area: 'Hussain Sagar',
    blurb: 'A sweeping lakeside loop around the west and north shores of Hussain Sagar.',
    difficulty: 'Easy',
    waypoints: [
      [17.4153, 78.4659, /^Necklace Road$/],
      [17.4300, 78.4629, /^Necklace Road$/],
      [17.4374, 78.4695, /^Necklace Road$/],
      [17.4310, 78.4865, /^Necklace Road$/],
    ],
    prefer: /^Necklace Road$/i,
  },
  {
    id: 'charminar',
    city: 'hyderabad',
    name: 'Charminar and Pathergatti',
    area: 'Old City',
    blurb: 'Up Charminar Road, round the Charminar itself, then north along the bustling Pathergatti Road.',
    difficulty: 'Hard',
    waypoints: [[17.3549, 78.4732, /^Charminar Road$/], [17.3616, 78.4747, /^Charminar Circle$/], [17.3686, 78.4760, /^Pathergatti Road$/]],
    prefer: /Pathergatti|Charminar/i,
  },
  {
    id: 'hitec-city',
    city: 'hyderabad',
    name: 'Cyber Towers to Jubilee Hills',
    area: 'HITEC City',
    blurb: 'From Cyber Towers past Inorbit Mall, across the Durgam Cheruvu cable bridge and along Road No. 36 to Jubilee Hills Checkpost.',
    difficulty: 'Medium',
    waypoints: [
      [17.4507, 78.3812],
      [17.4291, 78.3975, /^Durgam Cheruvu Bridge$/, 110],
      [17.4267, 78.4155, /Road No\.? ?36/, 135],
    ],
    prefer: /Cyber Towers|Inorbit|Durgam Cheruvu Bridge|Road No\.? ?36|Road Number 45/i,
  },
  {
    id: 'banjara-hills',
    city: 'hyderabad',
    name: 'Banjara Hills Road No. 1',
    area: 'Banjara Hills',
    blurb: 'Uphill from Masab Tank along Road No. 1, one of the city’s busiest arterials.',
    difficulty: 'Medium',
    waypoints: [[17.4040, 78.4522, /^Road Number 1$/], [17.4250, 78.4482, /^Road Number 1$/]],
    prefer: /^Road Number 1$/i,
    // also built in full detail (not driven by the route): the Masab Tank flyover, for the
    // flyover lesson (tools/lesson-routes.mjs)
    areas: [[[17.39965, 78.45045], [17.40012, 78.45073], [17.40375, 78.456], [17.40354, 78.4564], [17.403, 78.45754]]],
  },
  // ---------------------------------------------------------------- Bengaluru
  {
    id: 'vidhana-soudha',
    city: 'bengaluru',
    name: 'Vidhana Soudha and Cubbon Park',
    area: 'Central Bengaluru',
    blurb: 'Up Ambedkar Veedhi between the Vidhana Soudha and the High Court, then along Cubbon Road beside the park.',
    difficulty: 'Easy',
    waypoints: [[12.9772, 77.5898, /Ambedkar/, 45], [12.9843, 77.5972], [12.9758, 77.6131, /Cubbon/, 110]],
    prefer: /Ambedkar|Cubbon/i,
  },
  {
    id: 'mg-road',
    city: 'bengaluru',
    name: 'MG Road and Brigade Road',
    area: 'MG Road',
    blurb: 'East along MG Road under the metro line, then down busy Brigade Road with its shops and crowds.',
    difficulty: 'Medium',
    waypoints: [[12.9766, 77.5994], [12.9750, 77.6079], [12.9668, 77.6066, /Brigade/, 190]],
    prefer: /Mahatma Gandhi Road|Brigade Road/i,
  },
  {
    id: 'indiranagar',
    city: 'bengaluru',
    name: 'Indiranagar 100 Feet Road',
    area: 'Indiranagar',
    blurb: 'North up the tree-lined 100 Feet Road, past cafes, shops and busy junctions.',
    difficulty: 'Easy',
    waypoints: [[12.9626, 77.6416], [12.9840, 77.6405]],
    prefer: /100 Feet Road/i,
  },
  {
    id: 'hebbal',
    city: 'bengaluru',
    name: 'Bellary Road and Hebbal Flyover',
    area: 'Hebbal',
    blurb: 'North up Bellary Road from Mekhri Circle, over the Ganga Nagar flyover and onto the Hebbal flyover.',
    difficulty: 'Medium',
    waypoints: [[13.0172, 77.5840, /Bellary/, 5], [13.0462, 77.5913, /Hebbal Flyover|Bellary/, 15]],
    prefer: /Bellary Road|Hebbal Flyover|Ganga Nagar Flyover/i,
  },
  {
    id: 'basavanagudi',
    city: 'bengaluru',
    name: 'Basavanagudi and Gandhi Bazaar',
    area: 'Basavanagudi',
    blurb: 'Up D V Gundappa Road, through crowded Gandhi Bazaar, then down Bull Temple Road to the Nandi temple.',
    difficulty: 'Hard',
    waypoints: [[12.9394, 77.5715, /Gundappa/, 0], [12.9465, 77.5697, /Gandhi Bazaar/], [12.9408, 77.5669, /Bull Temple/, 180]],
    prefer: /Bull Temple|Gandhi Bazaar|Gundappa/i,
  },
  // ---------------------------------------------------------------- Mumbai
  {
    id: 'marine-drive',
    city: 'mumbai',
    name: 'Marine Drive',
    area: 'South Mumbai',
    blurb: 'North along the Queen\'s Necklace from Nariman Point to Girgaon Chowpatty, with the Arabian Sea beside you.',
    difficulty: 'Easy',
    waypoints: [[18.9297, 72.8219, /^Marine Drive$/, 25], [18.9545, 72.8137, /^Marine Drive$/, 320]],
    prefer: /^Marine Drive$/i,
  },
  {
    id: 'fort-csmt',
    city: 'mumbai',
    name: 'Fort and CSMT',
    area: 'Fort',
    blurb: 'Up D N Road from Hutatma Chowk past the old Fort buildings to the Chhatrapati Shivaji Maharaj Terminus.',
    difficulty: 'Medium',
    waypoints: [[18.9327, 72.8312, /Dadabhai Naoroji/, 0], [18.9430, 72.8345, /Dadabhai Naoroji/, 354]],
    prefer: /Dadabhai Naoroji/i,
  },
  {
    id: 'sea-link',
    city: 'mumbai',
    name: 'Bandra–Worli Sea Link',
    area: 'Worli and Bandra',
    blurb: 'Across the cable-stayed Sea Link over Mahim Bay, from Worli to Bandra.',
    difficulty: 'Medium',
    waypoints: [[19.0162, 72.8119, /Sea Link/, 22], [19.0438, 72.8256, /Sea Link/, 65]],
    prefer: /Sea Link/i,
  },
  {
    id: 'linking-road',
    city: 'mumbai',
    name: 'Linking Road, Bandra',
    area: 'Bandra and Khar',
    blurb: 'North up busy Linking Road from Bandra to Khar, past its famous street shops.',
    difficulty: 'Medium',
    waypoints: [[19.0600, 72.8365, /^Linking Road$/, 338], [19.0760, 72.8342, /^Linking Road$/, 2]],
    prefer: /^Linking Road$/i,
  },
  {
    id: 'juhu',
    city: 'mumbai',
    name: 'Juhu Tara Road',
    area: 'Juhu',
    blurb: 'South along Juhu Tara Road beside Juhu Beach, from Juhu towards Santacruz.',
    difficulty: 'Easy',
    waypoints: [[19.1040, 72.8269, /^Juhu Tara Road$/, 171], [19.0880, 72.8325, /^Juhu Tara Road$/, 152]],
    prefer: /^Juhu Tara Road$/i,
  },
  // ---------------------------------------------------------------- the practice town
  // A made-up town for the guided lessons only (tools/practice-town.mjs writes its map data;
  // nothing is downloaded). Never listed with the routes; every lesson is a stretch of it.
  {
    id: 'practice-town',
    city: 'none',
    hidden: true,
    synthetic: true,
    elevation: townElevation,
    name: 'Practice town',
    area: 'Practice town',
    blurb: 'The town the guided lessons are driven in.',
    difficulty: 'Easy',
    waypoints: TOUR,
    prefer: /^(Lake|Station|Ring|Hill|College) Road$|^(Market|Temple) Street$/,
  },
];

// Extra margin (metres) around the waypoints when downloading map data.
export const MARGIN_M = 450;
