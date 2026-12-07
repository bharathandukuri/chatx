const OBJECT_ID_HEX_RE = /^[0-9a-fA-F]{24}$/;

export interface ParsedMessageCursor {
  createdAt: Date;
  id?: string;
}

/** Encodes a composite pagination cursor from message timestamp and ObjectId. */
export function encodeMessageCursor(createdAt: Date, id: string): string {
  return `${createdAt.toISOString()}|${id}`;
}

/** Parses either a composite `<ISO>|<ObjectId>` cursor or a legacy ISO timestamp cursor. */
export function parseMessageCursor(cursor: string): ParsedMessageCursor | null {
  if (!cursor || typeof cursor !== "string") return null;

  const separatorIdx = cursor.indexOf("|");
  if (separatorIdx === -1) {
    const timestamp = Date.parse(cursor);
    if (Number.isNaN(timestamp)) return null;
    return { createdAt: new Date(timestamp) };
  }

  const datePart = cursor.slice(0, separatorIdx);
  const idPart = cursor.slice(separatorIdx + 1);
  if (!datePart || !OBJECT_ID_HEX_RE.test(idPart)) return null;

  const timestamp = Date.parse(datePart);
  if (Number.isNaN(timestamp)) return null;

  return { createdAt: new Date(timestamp), id: idPart };
}
