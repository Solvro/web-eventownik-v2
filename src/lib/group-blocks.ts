/** The blocks of one person from the group, for one block attribute */
export interface BlockChoice {
  fieldName: string;
  /** Block UUIDs saved before this submission */
  stored: string[];
  /** Block UUIDs picked in this submission */
  chosen: string[];
}

export interface OverfilledBlock {
  blockUuid: string;
  /** Places the group can take, including the ones its own members leave */
  free: number;
  /** Fields of the people joining the block */
  fieldNames: string[];
}

/**
 * Finds the blocks that would exceed their capacity once the whole group is saved. Only the blocks
 * that someone joins are checked, so people already in an over-capacity block can save again.
 * The backend applies the same rule.
 */
export function findOverfilledBlocks(
  choices: BlockChoice[],
  getOccupancy: (
    blockUuid: string,
  ) => { capacity: number | null; count: number } | undefined,
): OverfilledBlock[] {
  const joining = new Map<string, string[]>();
  const leaving = new Map<string, number>();
  for (const { fieldName, stored, chosen } of choices) {
    for (const blockUuid of chosen) {
      if (!stored.includes(blockUuid)) {
        joining.set(blockUuid, [...(joining.get(blockUuid) ?? []), fieldName]);
      }
    }
    for (const blockUuid of stored) {
      if (!chosen.includes(blockUuid)) {
        leaving.set(blockUuid, (leaving.get(blockUuid) ?? 0) + 1);
      }
    }
  }

  return [...joining].flatMap(([blockUuid, fieldNames]) => {
    const occupancy = getOccupancy(blockUuid);
    if (occupancy?.capacity == null) {
      return [];
    }
    // Clamped last: in an over-capacity block the freed places don't become available
    const free = Math.max(
      occupancy.capacity - occupancy.count + (leaving.get(blockUuid) ?? 0),
      0,
    );
    return fieldNames.length > free ? [{ blockUuid, free, fieldNames }] : [];
  });
}
