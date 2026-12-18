import { createContext, useContext } from "react";
import type { Data, Prefs } from "./model";
export type State = {
  data: Data;
  prefs: Prefs;
  demo: boolean;
  save: (v: Partial<Prefs>) => Promise<void>;
  write: <K extends Exclude<keyof Data, "version">>(
    k: K,
    row: Data[K][number],
    remove?: boolean,
  ) => Promise<void>;
  erase: (ids: string[]) => Promise<void>;
  go: (page: string) => void;
  toggle: () => void;
};
export const Context = createContext<State>(null!);
export const useApp = () => useContext(Context);
