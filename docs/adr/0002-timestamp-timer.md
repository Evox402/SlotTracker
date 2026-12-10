# 0002: Timer from timestamps, foreground-only alert

## Context
A slot timer must survive reloads, app switches and the phone locking. Browsers throttle or freeze timers in the
background, and an installed PWA can't schedule a local notification. A background alarm would need web push with a server.
The PRD rules out any backend.

## Decision
A running slot stores `startedAt` and `lengthMin`. Remaining time is always `startedAt + lengthMin − now`, computed by
`domain/rules.timerState`. A 1 s tick only re-renders. When the app is in the foreground and remaining time crosses 0,
`alert.timeUp()` vibrates and plays a short sound once per slot. In the background nothing rings. On return the UI
shows overtime.

## Consequences
- Timers are always correct after a reload or restart, and tests can drive them with a fake clock.
- The user isn't told in the background when time is up. The UI says "rings while the app is open". Background push is on the Later list.
- ±15 just rewrites `lengthMin`. Overtime is unlimited, and the slot only ends on Done or Cancel.
