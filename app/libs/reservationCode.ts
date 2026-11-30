import { randomBytes } from "node:crypto";

export function generateReservationCode() {
  return `LUM-${randomBytes(8).toString("hex").toUpperCase()}`;
}
