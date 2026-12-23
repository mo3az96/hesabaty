import { useSyncExternalStore } from 'react';

export type Answer = boolean | 'other';

export interface Question {
  title: string;
  lines: string[];
  action: string;
  /** Another way out, offered before the action. */
  other?: string;
  answer: (answer: Answer) => void;
}

let current: Question | null = null;
const listeners = new Set<() => void>();

function show(question: Question | null) {
  current = question;
  listeners.forEach((listener) => listener());
}

/** Asks in a dialog (see ConfirmHost) and waits for the answer. */
export function confirm(question: Omit<Question, 'answer'>): Promise<Answer> {
  return new Promise((resolve) => {
    show({
      ...question,
      answer: (yes) => {
        show(null);
        resolve(yes);
      },
    });
  });
}

export function useQuestion(): Question | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
