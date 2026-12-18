import { defaults, prefsSchema, type Prefs } from "./model";
export const extension = !!globalThis.chrome?.runtime?.id;
export async function preferences(): Promise<Prefs> {
  const value = extension
    ? (await chrome.storage.local.get("prefs")).prefs
    : JSON.parse(localStorage.getItem("prefs") || "null");
  return prefsSchema.parse({ ...defaults, ...value });
}
export async function save(prefs: Prefs) {
  if (extension) await chrome.storage.local.set({ prefs });
  else localStorage.setItem("prefs", JSON.stringify(prefs));
}
