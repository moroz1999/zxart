/** SVG icon of each kind of entity, by its structure type; no two kinds of work share one. */
const ENTITY_TYPE_ICONS: Readonly<Record<string, string>> = {
  author: 'person',
  authorAlias: 'person',
  group: 'group',
  groupAlias: 'group',
  party: 'trophy',
  zxProd: 'gamepad',
  zxRelease: 'hw-disk',
  zxPicture: 'image',
  zxMusic: 'music-note',
  pressArticle: 'newspaper',
  country: 'globe',
  city: 'location',
};

export function entityTypeIcon(structureType: string): string {
  return ENTITY_TYPE_ICONS[structureType] ?? 'list';
}
