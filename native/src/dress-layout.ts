export const DRESS_WORN_POSITIONS = {
  'blue-shirt': { left: '10.25%', top: '46.8%', width: '27%', height: '27.5%' },
  'purple-sweater': { left: '7.54%', top: '45.96%', width: '32.73%', height: '30.45%' },
  pants: { left: '17.67%', top: '70.16%', width: '12.33%', height: '14.92%' },
  shorts: { left: '17.75%', top: '72.15%', width: '12.3%', height: '11.1%' },
  'coral-bow-shorts': { left: '16.52%', top: '71.04%', width: '14.76%', height: '13.32%' },
  skirt: { left: '15.25%', top: '67.25%', width: '17.15%', height: '15.9%' },
  dress: { left: '12.35%', top: '45.25%', width: '23.5%', height: '34.8%' },
  beanie: { left: '14.38%', top: '10.2%', width: '19.2%', height: '18.3%' },
  'top-hat': { left: '15.58%', top: '4.2%', width: '16.8%', height: '24%' },
  socks: { left: '13.71%', top: '79.44%', width: '19.4%', height: '14.12%' },
  'black-shoes': { left: '14.88%', top: '78.84%', width: '18.48%', height: '13.75%' },
  glasses: { left: '14.98%', top: '27.18%', width: '18.25%', height: '7.05%' },
} as const;

export const DRESS_ITEM_LAYOUT = {
  'blue-shirt': { position: 'blue-shirt', viewBox: undefined },
  'coral-shirt': { position: 'blue-shirt', viewBox: undefined },
  'striped-shirt': { position: 'blue-shirt', viewBox: '6 39 244 177' },
  'purple-sweater': { position: 'purple-sweater', viewBox: undefined },
  pants: { position: 'pants', viewBox: undefined },
  'sage-pants': { position: 'pants', viewBox: undefined },
  shorts: { position: 'shorts', viewBox: undefined },
  'orange-shorts': { position: 'shorts', viewBox: undefined },
  'coral-bow-shorts': { position: 'coral-bow-shorts', viewBox: '18 53 220 150' },
  skirt: { position: 'skirt', viewBox: undefined },
  'violet-skirt': { position: 'skirt', viewBox: undefined },
  'flower-skirt': { position: 'skirt', viewBox: '6 31 244 194' },
  'pleated-skirt': { position: 'skirt', viewBox: '14 50 228 155' },
  dress: { position: 'dress', viewBox: undefined },
  'mint-dress': { position: 'dress', viewBox: undefined },
  beanie: { position: 'beanie', viewBox: undefined },
  'blue-beanie': { position: 'beanie', viewBox: undefined },
  'red-band-top-hat': { position: 'top-hat', viewBox: '42 59 172 138' },
  socks: { position: 'socks', viewBox: undefined },
  'black-shoes': { position: 'black-shoes', viewBox: undefined },
  glasses: { position: 'glasses', viewBox: undefined },
} as const;

export type DressItemId = keyof typeof DRESS_ITEM_LAYOUT;

export const DRESS_LAYERS = {
  character: 2,
  bottoms: 5,
  shell: 4,
  front: 6,
} as const;

export const DRESS_SOCK_ART_WIDTH = '47.82%';
