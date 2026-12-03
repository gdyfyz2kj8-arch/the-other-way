/** Mark a button so the click plays this effect instead of the ordinary click. */
export function tagSfx<T extends { setData(key: string, value: unknown): unknown }>(obj: T, key: string): T {
  obj.setData('sfx', key);
  return obj;
}
