/**
 * Parse Overpass JSON or OSM XML (.osm) into one normalized shape.
 */
import { XMLParser } from 'fast-xml-parser';

export type Tags = Record<string, string>;

export interface OsmNode {
  id: number;
  lat: number;
  lon: number;
  tags?: Tags;
}

export interface OsmWay {
  id: number;
  nodes: number[];
  tags?: Tags;
}

export interface OsmMember {
  type: 'node' | 'way' | 'relation';
  ref: number;
  role: string;
}

export interface OsmRelation {
  id: number;
  members: OsmMember[];
  tags?: Tags;
}

export interface OsmData {
  nodes: Map<number, OsmNode>;
  ways: Map<number, OsmWay>;
  relations: Map<number, OsmRelation>;
}

/** Overpass-style JSON element, also the format our cache files use. */
export type OverpassElement =
  | { type: 'node'; id: number; lat: number; lon: number; tags?: Tags }
  | { type: 'way'; id: number; nodes: number[]; tags?: Tags }
  | { type: 'relation'; id: number; members: OsmMember[]; tags?: Tags };

export interface OverpassJson {
  elements: OverpassElement[];
  [key: string]: unknown;
}

export function emptyOsm(): OsmData {
  return { nodes: new Map(), ways: new Map(), relations: new Map() };
}

export function addElement(data: OsmData, el: OverpassElement): void {
  if (el.type === 'node') {
    const prev = data.nodes.get(el.id);
    data.nodes.set(el.id, { id: el.id, lat: el.lat, lon: el.lon, tags: el.tags ?? prev?.tags });
  } else if (el.type === 'way') {
    const prev = data.ways.get(el.id);
    // Overpass "out skel" repeats ways without tags; keep the richer copy.
    data.ways.set(el.id, { id: el.id, nodes: el.nodes, tags: el.tags ?? prev?.tags });
  } else {
    const prev = data.relations.get(el.id);
    data.relations.set(el.id, { id: el.id, members: el.members, tags: el.tags ?? prev?.tags });
  }
}

export function parseOverpassJson(json: OverpassJson): OsmData {
  const data = emptyOsm();
  for (const el of json.elements) addElement(data, el);
  return data;
}

function asArray<T>(v: T | T[] | undefined): T[] {
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

interface XmlTag {
  k: string;
  v: string;
}

function xmlTags(raw: XmlTag | XmlTag[] | undefined): Tags | undefined {
  const list = asArray(raw);
  if (list.length === 0) return undefined;
  const tags: Tags = {};
  for (const t of list) tags[String(t.k)] = String(t.v);
  return tags;
}

/** Parse an OSM XML document into Overpass-style elements. */
export function osmXmlToElements(xml: string): OverpassElement[] {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    parseAttributeValue: false,
    isArray: (name) => ['node', 'way', 'relation', 'tag', 'nd', 'member'].includes(name),
  });
  const doc = parser.parse(xml);
  const osm = doc.osm ?? {};
  const out: OverpassElement[] = [];
  for (const n of asArray(osm.node) as Array<Record<string, unknown>>) {
    if (n.visible === 'false') continue;
    out.push({
      type: 'node',
      id: Number(n.id),
      lat: Number(n.lat),
      lon: Number(n.lon),
      tags: xmlTags(n.tag as XmlTag[] | undefined),
    });
  }
  for (const w of asArray(osm.way) as Array<Record<string, unknown>>) {
    if (w.visible === 'false') continue;
    out.push({
      type: 'way',
      id: Number(w.id),
      nodes: asArray(w.nd as Array<{ ref: string }>).map((nd) => Number(nd.ref)),
      tags: xmlTags(w.tag as XmlTag[] | undefined),
    });
  }
  for (const r of asArray(osm.relation) as Array<Record<string, unknown>>) {
    if (r.visible === 'false') continue;
    out.push({
      type: 'relation',
      id: Number(r.id),
      members: asArray(r.member as Array<Record<string, string>>).map((m) => ({
        type: m.type as OsmMember['type'],
        ref: Number(m.ref),
        role: m.role ?? '',
      })),
      tags: xmlTags(r.tag as XmlTag[] | undefined),
    });
  }
  return out;
}

export function parseOsmXml(xml: string): OsmData {
  const data = emptyOsm();
  for (const el of osmXmlToElements(xml)) addElement(data, el);
  return data;
}

/** Parse a raw cache file by sniffing its contents. */
export function parseRaw(text: string): OsmData {
  const trimmed = text.trimStart();
  if (trimmed.startsWith('<')) return parseOsmXml(text);
  return parseOverpassJson(JSON.parse(text) as OverpassJson);
}

export function toOverpassJson(data: OsmData, meta: Record<string, unknown> = {}): OverpassJson {
  const elements: OverpassElement[] = [];
  const byId = <T extends { id: number }>(m: Map<number, T>) => [...m.values()].sort((a, b) => a.id - b.id);
  for (const n of byId(data.nodes)) elements.push({ type: 'node', id: n.id, lat: n.lat, lon: n.lon, ...(n.tags ? { tags: n.tags } : {}) });
  for (const w of byId(data.ways)) elements.push({ type: 'way', id: w.id, nodes: w.nodes, ...(w.tags ? { tags: w.tags } : {}) });
  for (const r of byId(data.relations)) elements.push({ type: 'relation', id: r.id, members: r.members, ...(r.tags ? { tags: r.tags } : {}) });
  return { ...meta, elements };
}
