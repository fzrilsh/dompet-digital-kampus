export type FaultPoint = "Transfer.AfterDebit";

export interface IFaultInjector {
  hit(point: FaultPoint): void;
}

export class NoOpFaultInjector implements IFaultInjector {
  hit(_point: FaultPoint): void {}
}

export class SimulatedFaultError extends Error {
  readonly point: FaultPoint;

  constructor(point: FaultPoint) {
    super(`Simulasi kegagalan pada titik ${point}`);
    this.name = "SimulatedFaultError";
    this.point = point;
  }
}

export class PointFaultInjector implements IFaultInjector {
  private readonly targetPoint: FaultPoint;

  constructor(targetPoint: FaultPoint) {
    this.targetPoint = targetPoint;
  }

  hit(point: FaultPoint): void {
    if (point === this.targetPoint) {
      throw new SimulatedFaultError(point);
    }
  }
}

export function resolveRequestFaultInjector(
  headerValue: string | string[] | undefined,
  enabled: boolean,
  fallbackInjector: IFaultInjector = new NoOpFaultInjector(),
): IFaultInjector {
  if (!enabled) {
    return fallbackInjector;
  }

  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (raw?.trim().toLowerCase() === "after-debit") {
    return new PointFaultInjector("Transfer.AfterDebit");
  }

  return fallbackInjector;
}
