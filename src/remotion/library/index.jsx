import React from 'react';
import { Hero3D } from '../Hero3D';
import { IconGrid, OrgTree, PhoneApps, PriceTag, Wireframe } from './Illustrations';
import { Figures } from './Figures';
import { Cityscape, Crowd, Metaphor, WorldMap } from './Report';
import { BigNumber } from './BigNumber';
import { Bars } from './Bars';
import { LineChart } from './LineChart';
import { Donut } from './Donut';
import { Timeline } from './Timeline';
import { MathDraw } from './MathDraw';

/** Library graphic types that have a component. A test keeps this in step with src/graphics.js. */
export const LIBRARY_RENDERED = ['bigNumber', 'bars', 'line', 'donut', 'timeline', 'hero3d', 'phoneApps', 'wireframe', 'orgTree', 'priceTag', 'iconGrid', 'figures', 'crowd', 'cityscape', 'worldMap', 'metaphor', 'mathDraw'];

/** One validated library graphic (shapes: src/graphics.js). null for a type without a component. */
export const LibraryVisual = ({ visual, accent, isShort, start }) => {
  const props = { visual, accent, isShort, start };
  switch (visual.type) {
    case 'bigNumber':
      return <BigNumber {...props} />;
    case 'bars':
      return <Bars {...props} />;
    case 'line':
      return <LineChart {...props} />;
    case 'donut':
      return <Donut {...props} />;
    case 'timeline':
      return <Timeline {...props} />;
    case 'phoneApps':
      return <PhoneApps {...props} />;
    case 'wireframe':
      return <Wireframe {...props} />;
    case 'orgTree':
      return <OrgTree {...props} />;
    case 'priceTag':
      return <PriceTag {...props} />;
    case 'iconGrid':
      return <IconGrid {...props} />;
    case 'figures':
      return <Figures {...props} />;
    case 'crowd':
      return <Crowd {...props} />;
    case 'cityscape':
      return <Cityscape {...props} />;
    case 'worldMap':
      return <WorldMap {...props} />;
    case 'metaphor':
      return <Metaphor {...props} />;
    case 'mathDraw':
      return <MathDraw {...props} />;
    case 'hero3d':
      return <Hero3D object={visual.object} label={visual.label} accent={accent} isShort={isShort} start={start} />;
    default:
      return null;
  }
};
