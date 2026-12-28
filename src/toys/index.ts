import type { Toy, ToyOptions } from '../toy';
import { BoatToy } from './boat';
import { DropToy } from './drop';
import { FilmToy } from './film';
import { KneadToy } from './knead';
import { MagnetToy } from './magnets';
import { MarbleToy } from './marble';
import { PlateToy } from './plate';
import { WheelToy } from './wheel';

export interface Exhibit { id: string; name: string; ground: string; dark?: boolean; make(o: ToyOptions): Toy }

export const exhibits: Exhibit[] = [
  { id: 'fold', name: 'Fold', ground: '#17595e', dark: true, make: (o) => new FilmToy(o) },
  { id: 'cusp', name: 'Cusp', ground: '#e9ac2e', make: (o) => new WheelToy(o) },
  { id: 'cusp-at-sea', name: 'Cusp, at sea', ground: '#f2c49b', make: (o) => new BoatToy(o) },
  { id: 'swallowtail', name: 'Swallowtail', ground: '#93c0cd', make: (o) => new MarbleToy(o) },
  { id: 'butterfly', name: 'Butterfly', ground: '#8f9c45', make: (o) => new MagnetToy(o) },
  { id: 'elliptic', name: 'Elliptic umbilic', ground: '#b3a0d6', make: (o) => new PlateToy(o) },
  { id: 'hyperbolic', name: 'Hyperbolic umbilic', ground: '#12163a', dark: true, make: (o) => new DropToy(o) },
  { id: 'parabolic', name: 'Parabolic umbilic', ground: '#2c0f1d', dark: true, make: (o) => new KneadToy(o) },
];
