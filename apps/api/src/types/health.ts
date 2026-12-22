export interface HealthResponse {
  status: "ok";
  message: string;
}

export type ReadinessResponse =
  | {
      status: "ready";
      database: "up";
    }
  | {
      status: "not_ready";
      database: "down";
    };
