export type DeferredTask = () => Promise<void> | void;

/**
 * Runs work after the HTTP response has been sent (e.g. issue a token and send an email),
 * so the response time does not depend on it.
 *
 * - `schedule` returns immediately and never throws; a failing task is logged and does not
 *   affect the request or the process.
 * - `settle` resolves once every scheduled task (including tasks scheduled by other tasks)
 *   has finished. Tests call it before asserting on the side effects.
 */
export abstract class DeferredTasks {
  /** @param name kebab-case label used in logs (e.g. `send-password-reset-email`). */
  abstract schedule(name: string, task: DeferredTask): void;
  abstract settle(): Promise<void>;
}
