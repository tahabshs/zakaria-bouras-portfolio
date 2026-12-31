import { CatmullRomCurve3, Vector2, Vector3 } from 'three';

/**
 * Zakaria's guitar, traced from the photo taken from above in Saint-Louis.
 * Points are pixels in an enlarged crop of that photo. `place` turns them into centimetres:
 * x runs from the bridge (0) to the nut (64.8), y points to the bass side, z towards the audience.
 */
export type Pixel = readonly [number, number];

/** The distance from bridge to nut: a standard 648 mm scale. */
export const SCALE = 64.8;
const PIXELS_PER_CM = 22;
const NUT: Pixel = [1523, 335];
const ALONG = [0.7023, -0.7119] as const;
const ORIGIN = [NUT[0] - SCALE * PIXELS_PER_CM * ALONG[0], NUT[1] - SCALE * PIXELS_PER_CM * ALONG[1]] as const;

export function place([px, py]: Pixel): Vector2 {
  const [dx, dy] = [(px - ORIGIN[0]) / PIXELS_PER_CM, (py - ORIGIN[1]) / PIXELS_PER_CM];
  return new Vector2(dx * ALONG[0] + dy * ALONG[1], dx * ALONG[1] - dy * ALONG[0]);
}

/** A smooth line through the points. An open line keeps its ends sharp. */
export function smooth(points: readonly Pixel[], count: number, closed = false): Vector2[] {
  const curve = new CatmullRomCurve3(points.map((p) => { const { x, y } = place(p); return new Vector3(x, y, 0); }), closed, 'centripetal');
  const spaced = curve.getSpacedPoints(count).map(({ x, y }) => new Vector2(x, y));
  return closed ? spaced.slice(0, -1) : spaced;
}

export const BODY: Pixel[] = [
  [845, 900], [806, 893], [779, 858], [767, 812], [776, 768], [803, 732], [827, 705], [824, 680], [790, 671], [750, 683], [710, 710],
  [675, 745], [645, 787], [620, 832], [597, 878], [571, 925], [540, 964], [500, 995], [450, 1014], [395, 1031], [338, 1052], [278, 1080],
  [220, 1118], [172, 1165], [137, 1220], [119, 1282], [120, 1346], [139, 1412], [174, 1466], [217, 1520], [268, 1586], [320, 1648],
  [375, 1703], [430, 1746], [492, 1774], [558, 1787], [622, 1779], [680, 1753], [729, 1709], [764, 1650], [785, 1588], [804, 1518],
  [830, 1450], [866, 1396], [910, 1361], [962, 1338], [1018, 1312], [1069, 1276], [1104, 1233], [1119, 1190], [1111, 1157], [1087, 1146],
  [1052, 1156], [1012, 1176], [970, 1185], [931, 1171], [906, 1139], [894, 1098], [892, 1050], [880, 965],
];

/** The pickguard, as smooth lines that meet in corners. */
export const GUARD: Pixel[][] = [
  [[795, 975], [789, 945], [775, 926], [760, 922], [744, 933], [725, 960], [702, 997], [671, 1034], [630, 1062], [576, 1084], [520, 1110], [466, 1145], [426, 1190], [404, 1240], [408, 1282], [432, 1300]],
  [[568, 1430], [598, 1486], [624, 1550], [637, 1610], [645, 1664], [659, 1697], [683, 1708], [712, 1694], [740, 1655], [762, 1600], [783, 1530], [805, 1466], [836, 1406], [880, 1361], [932, 1325], [986, 1299], [1040, 1263], [1080, 1225], [1100, 1187], [1090, 1163], [1065, 1171], [1030, 1194], [985, 1210], [940, 1202], [905, 1178], [880, 1142], [864, 1098]],
];
export const GUARD_SCREWS: Pixel[] = [[763, 937], [593, 1097], [465, 1165], [423, 1265], [582, 1442], [680, 1687], [760, 1556], [828, 1380], [943, 1292], [1078, 1195], [851, 1136]];

/** First and last magnet of each pickup, bass side first, from bridge to neck. */
export const PICKUPS: [Pixel, Pixel][] = [[[535, 1240], [605, 1350]], [[621, 1156], [707, 1245]], [[718, 1061], [803, 1145]]];
export const KNOBS: Pixel[] = [[650, 1416], [688, 1522], [697, 1636]];
export const SWITCH: [Pixel, Pixel] = [[762, 1400], [758, 1503]];
export const BRIDGE: [Pixel, Pixel, Pixel, Pixel] = [[445, 1282], [390, 1343], [520, 1492], [580, 1413]];
export const ARM: [number, number, number][] = [[527, 1462, 3], [518, 1476, 4], [500, 1504, 4.7], [470, 1560, 5], [430, 1640, 5.1], [412, 1705, 5.2], [401, 1765, 5.3]];
export const ARM_TIP: [number, number, number][] = [[401, 1765, 5.3], [380, 1855, 5.5]];
export const JACK: [Pixel, Pixel] = [[515, 1560], [566, 1764]];
export const STRAP_BUTTONS: [Pixel, Pixel] = [[822, 684], [262, 1580]];

export const HEAD: Pixel[][] = [
  [[1487, 302], [1484, 270], [1482, 245]],
  [[1482, 245], [1560, 206], [1640, 166], [1720, 126], [1790, 93], [1826, 88], [1848, 104], [1852, 132], [1838, 164], [1804, 188], [1762, 205]],
  [[1762, 205], [1742, 246], [1716, 298], [1682, 338]],
  [[1682, 338], [1650, 333], [1615, 336], [1585, 349], [1561, 368]],
];
export const POSTS: Pixel[] = [[1530, 250], [1578, 227], [1626, 203], [1675, 178], [1722, 154], [1770, 128]];
export const STRING_TREES: Pixel[] = [[1597, 258], [1655, 243]];
