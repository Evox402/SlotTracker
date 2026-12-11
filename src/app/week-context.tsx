import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { timeUp } from '../alert';
import { now as clockNow } from '../clock';
import { timerState, type WeekView } from '../domain/rules';
import { weekStartOf } from '../domain/week';
import type { Category, Settings } from '../domain/types';
import { loadWeekData, viewOf, type WeekData } from './week-data';

interface WeekState {
  data: WeekData;
  view: WeekView;
  now: Date;
}

const Ctx = createContext<WeekState | null>(null);

export function useWeek(): WeekState {
  const state = useContext(Ctx);
  if (!state) throw new Error('useWeek outside WeekProvider');
  return state;
}

function useNow(everySec: number): Date {
  const [now, setNow] = useState(clockNow);
  useEffect(() => {
    const id = setInterval(() => setNow(clockNow()), everySec * 1000);
    return () => clearInterval(id);
  }, [everySec]);
  return now;
}

/** Rings once per slot, only when the app sees the countdown cross zero (ADR 0002). */
function useTimeUpAlert(slotId: string | undefined, overtime: boolean | undefined): void {
  const seenCounting = useRef(new Set<string>());
  const rung = useRef(new Set<string>());
  useEffect(() => {
    if (!slotId || overtime === undefined) return;
    if (!overtime) seenCounting.current.add(slotId);
    else if (seenCounting.current.has(slotId) && !rung.current.has(slotId)) {
      rung.current.add(slotId);
      timeUp();
    }
  }, [slotId, overtime]);
}

export function WeekProvider({ children }: { children: ReactNode }) {
  const [running, setRunning] = useState(false);
  const now = useNow(running ? 1 : 30);
  const weekStart = weekStartOf(now);
  const data = useLiveQuery(() => loadWeekData(clockNow()), [weekStart]);
  const view = data ? viewOf(data, now) : undefined;
  const runningSlot = view?.running?.slot;
  const isRunning = runningSlot !== undefined;
  if (isRunning !== running) setRunning(isRunning);
  const timer = runningSlot && timerState(runningSlot, now);
  useTimeUpAlert(runningSlot?.id, timer?.overtime);

  if (!data || !view) return null;
  return <Ctx.Provider value={{ data, view, now }}>{children}</Ctx.Provider>;
}

export type { Category, Settings };
