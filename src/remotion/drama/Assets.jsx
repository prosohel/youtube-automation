import React from 'react';
import { lined } from './Line';

/*
 * Scenery and props Claude drew for this story (src/dramaAssets.js): each item is a checked element tree
 * { tag, attrs, children } of plain shapes. They are built with React.createElement, never from markup text, so
 * nothing but the whitelisted shapes and numbers can reach the page. Each stands on the ground in a 400 x 400 box.
 * Outlines are re-sized here so they come out as thick on screen as the people's (the camera zoom and the item's own
 * scale would otherwise change them).
 */

const AT_X = { 'far-left': 0.17, left: 0.29, center: 0.5, right: 0.71, 'far-right': 0.83 }; // kept inside what even a full frame shows (the camera zooms in a little)
// how tall an item stands against a person: small = below the waist (a basket, a bicycle), medium = about a person (a
// rickshaw, a door), large = taller than a person (a tree, a hut, a stall)
const HEIGHT = { small: 0.5, medium: 1, large: 1.7 };
const WIDTH = { small: 0.3, medium: 0.5, large: 0.7 }; // the most of the view's width an item may take

const PROP = { 'fill-opacity': 'fillOpacity', 'stroke-opacity': 'strokeOpacity', 'stroke-width': 'strokeWidth', 'stroke-linecap': 'strokeLinecap', 'stroke-linejoin': 'strokeLinejoin' };

/** A checked element tree as React elements, every outline `ink` wide (in the tree's own units). */
export function build(node, ink, key) {
  const props = { key };
  for (const [k, v] of Object.entries(node.attrs || {})) props[PROP[k] || k] = v;
  if (props.stroke && props.stroke !== 'none') {
    props.strokeWidth = ink;
    props.strokeLinejoin = props.strokeLinejoin || 'round';
  }
  return React.createElement(node.tag, props, ...(node.children || []).map((c, i) => build(c, ink, i)));
}

/**
 * The items of a shot, behind the people (`front` false) or in front of their feet (`front` true).
 * `feet`: the world y of the people's feet; `floorY`: where the room's floor starts; `cam`: the shot's camera
 * ({ fx, fy, tx, ty, zoom }); `avoid`: [x0, x1], the world span the people stand in. Items are sized by what they
 * draw (their bounding box, so a small picture in a corner of its 400 box is not left tiny) and by their height
 * against a person (`personH`), placed against the part of the world the camera shows, and kept out of the people's
 * span: beside them or not at all.
 * A shot that does not show the ground (a waist-up shot) shows no items, rather than floating ones.
 */
const ItemsDrawn = ({ items, front = false, W, H, feet, floorY, cam, avoid, personH }) => {
  const list = (items || []).filter((it) => Boolean(it.front) === front);
  if (!list.length) return null;
  const zoom = cam.zoom;
  const viewW = W / zoom;
  const viewH = H / zoom;
  const bottom = cam.fy + (H - cam.ty) / zoom; // the world y of the frame's bottom edge
  if (feet > bottom - viewH * 0.04) return null;
  const left = cam.fx - viewW * 0.47;
  const right = cam.fx + viewW * 0.47;
  const gap = viewW * 0.02;
  return (
    <g>
      {list.map((it, i) => {
        const [x0, y0, x1, y1] = it.box || [0, 0, 400, 400];
        const bw = Math.max(1, x1 - x0);
        const bh = Math.max(1, y1 - y0);
        // by height against the people, but never wider or taller than a share of the view
        let k = Math.min((personH * (HEIGHT[it.size] || HEIGHT.medium)) / bh, (viewW * (WIDTH[it.size] || WIDTH.medium)) / bw, (viewH * 0.7) / bh);
        const side = it.at === 'center' ? 0 : AT_X[it.at] < 0.5 ? -1 : 1;
        let behind = false;
        let cx = cam.fx + ((AT_X[it.at] ?? 0.29) - 0.5) * viewW * 0.94;
        if (side && avoid) {
          // the free room between the people and the edge of the view on this side; shrink to fit it, or leave the item out
          // (it may stand half behind the people, further back on the floor, but is never smaller than 60% of what it was drawn for)
          const room = (side < 0 ? avoid[0] - gap - left : right - (avoid[1] + gap)) + bw * k * 0.5;
          if (room < bw * k * 0.6) return null;
          if (room < bw * k) k = room / bw;
          const w = bw * k;
          cx = side < 0 ? Math.min(cx, avoid[0] - gap + w * 0.5 - w / 2) : Math.max(cx, avoid[1] + gap - w * 0.5 + w / 2);
          behind = side < 0 ? cx + w / 2 > avoid[0] : cx - w / 2 < avoid[1];
        }
        // beside the people: on their ground; at the centre: far behind them, higher up the floor
        const base = it.at === 'center' || behind ? floorY + (feet - floorY) * 0.35 : feet - (front ? 0 : (feet - floorY) * 0.05);
        const ink = Math.min(3.4, Math.max(1.6, (W * 0.0075) / zoom / k)); // like the people's on screen where it can be, but thin shapes (a leaf, a spoke) are only a few units wide: a heavier line would fill them
        return (
          <g key={i} transform={`translate(${cx} ${base}) scale(${k}) translate(${-(x0 + x1) / 2} ${-y1})`}>
            {build(it.tree, ink, 'r')}
          </g>
        );
      })}
    </g>
  );
};

export const Items = lined(ItemsDrawn);
