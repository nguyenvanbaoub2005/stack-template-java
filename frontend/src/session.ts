import { createContext, useContext } from "react";
import type { User } from "./api";

// ログインしている人。App.tsx で持ち、画面は useSession() で読む
export type Session = { user: User | null; setUser: (user: User | null) => void };

export const SessionContext = createContext<Session>({ user: null, setUser: () => {} });

export function useSession(): Session {
  return useContext(SessionContext);
}
