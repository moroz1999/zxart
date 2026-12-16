/**
 * Minimal reference to a business entity (the value of an entity autocomplete /
 * relation picker): the structure-element id and its display title.
 */
export interface EntityRef {
  id: number;
  title: string;
}

/** An entity a relation picker found, with the structure type that tells its kind. */
export interface FoundEntityRef extends EntityRef {
  type: string;
}
