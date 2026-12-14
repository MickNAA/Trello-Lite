import type { BoardState } from "../types";

export function createSeedState(): BoardState {
  return {
    boardOrder: [],
    boards: {},
    lists: {},
    cards: {},
    labels: {},
  };
}
