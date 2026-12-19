export const PLACES = Object.freeze([
  { id: 'bakery', name: 'Panadería La Espiga', activity: 'eat' },
  { id: 'home', name: 'Casa', x: 18, y: 24, activity: 'rest' },
  { id: 'warehouse', name: 'Depósito', x: 76, y: 25, activity: 'work' },
  {
    id: 'school',
    name: 'Centro de formación',
    x: 48,
    y: 15,
    activity: 'training',
  },
  { id: 'park', name: 'Plaza', x: 48, y: 62, activity: 'socialize' },
  { id: 'garage', name: 'Taller', x: 80, y: 78, activity: 'repair' },
]);
export function moveTo(state, id) {
  if (!PLACES.some((p) => p.id === id)) throw Error('Lugar desconocido');
  return { ...state, location: id };
}
