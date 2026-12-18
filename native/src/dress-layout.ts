export const DRESS_WORN_POSITIONS = {
  'blue-shirt': { left: '10.42%', top: '46.5%', width: '27%', height: '29.1%' },
  'coral-bow-shorts': { left: '16.08%', top: '70.3%', width: '15.64%', height: '13.32%' },
  'flower-skirt': { left: '14.39%', top: '67.75%', width: '18.87%', height: '17.49%' },
  'pleated-skirt': { left: '14.71%', top: '68.75%', width: '18.24%', height: '14.44%' },
  dress: { left: '8.98%', top: '46.25%', width: '29.45%', height: '34.8%' },
  beanie: { left: '14.38%', top: '9.12%', width: '19.2%', height: '19.38%' },
  'blue-beanie': { left: '14.38%', top: '8.53%', width: '19.2%', height: '19.97%' },
  'top-hat': { left: '15.58%', top: '4.2%', width: '16.8%', height: '24%' },
  socks: { left: '15.72%', top: '82.02%', width: '16.57%', height: '11.28%' },
  'black-shoes': { left: '13.61%', top: '79.9%', width: '20.13%', height: '13%' },
  glasses: { left: '15.66%', top: '26.27%', width: '17.28%', height: '9.22%' },
  'round-glasses': { left: '15.9%', top: '26.57%', width: '16.47%', height: '8.6%' },
} as const;

export const DRESS_ITEM_LAYOUT = {
  'blue-shirt': { position: 'blue-shirt', viewBox: '44.01 156.21 986.31 716.06' },
  'coral-shirt': { position: 'blue-shirt', viewBox: '42.93 144.74 987.88 732.67' },
  'striped-shirt': { position: 'blue-shirt', viewBox: '52.94 152.01 986.28 716.39' },
  shorts: { position: 'coral-bow-shorts', viewBox: '48.6 179.57 982.8 655.97' },
  'orange-shorts': { position: 'coral-bow-shorts', viewBox: '47.16 179.76 985.66 655.41' },
  'coral-bow-shorts': { position: 'coral-bow-shorts', viewBox: '73.76 208.17 932.48 633.86' },
  'flower-skirt': { position: 'flower-skirt', viewBox: '42.22 148.17 995.56 785.33' },
  'pleated-skirt': { position: 'pleated-skirt', viewBox: '57.05 219.67 962.36 648.62' },
  dress: { position: 'dress', viewBox: '37.64 51.32 1004.72 973.26' },
  'mint-dress': { position: 'dress', viewBox: '37.64 51.32 1004.72 973.26' },
  beanie: { position: 'beanie', viewBox: '63.67 160.41 917.12 715.17' },
  'blue-beanie': { position: 'blue-beanie', viewBox: '83.15 91.15 913.47 734.52' },
  'red-band-top-hat': { position: 'top-hat', viewBox: '45.43 122.02 991.38 789.52' },
  socks: { position: 'socks', viewBox: '105.51 385.37 856.97 397.03' },
  'black-shoes': { position: 'black-shoes', viewBox: '60.93 324.23 958.15 451.7' },
  glasses: { position: 'glasses', viewBox: '92.42 365.04 895.15 369.11' },
  'yellow-glasses': { position: 'glasses', viewBox: '92.42 365.04 895.15 369.11' },
  'round-glasses': { position: 'round-glasses', viewBox: '120.56 371.64 835.02 336.71' },
} as const;

export type DressItemId = keyof typeof DRESS_ITEM_LAYOUT;

export const DRESS_LAYERS = {
  character: 2,
  feet: 3,
  bottoms: 5,
  shell: 4,
  front: 6,
} as const;

