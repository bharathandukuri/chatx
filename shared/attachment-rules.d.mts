export declare const ATTACHMENT_MAX_FILES: 10;
export declare const DEFAULT_MAX_FILE_SIZE_MB: 25;
export declare const AVATAR_MAX_FILE_SIZE_MB: 5;

export declare const AVATAR_ACCEPTED_MIMES_BY_EXTENSION: {
  readonly ".jpg": readonly ["image/jpeg", "image/jpg"];
  readonly ".jpeg": readonly ["image/jpeg", "image/jpg"];
  readonly ".png": readonly ["image/png"];
  readonly ".webp": readonly ["image/webp"];
};

export declare const ATTACHMENT_ACCEPTED_MIMES_BY_EXTENSION: {
  readonly ".jpg": readonly ["image/jpeg", "image/jpg"];
  readonly ".jpeg": readonly ["image/jpeg", "image/jpg"];
  readonly ".png": readonly ["image/png"];
  readonly ".webp": readonly ["image/webp"];
  readonly ".gif": readonly ["image/gif"];
  readonly ".avif": readonly ["image/avif"];
  readonly ".mp4": readonly ["video/mp4"];
  readonly ".mov": readonly ["video/quicktime"];
  readonly ".webm": readonly ["video/webm", "audio/webm"];
  readonly ".mkv": readonly [
    "video/x-matroska",
    "video/matroska",
    "application/octet-stream",
  ];
  readonly ".mp3": readonly ["audio/mpeg", "audio/mp3"];
  readonly ".wav": readonly [
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/vnd.wave",
  ];
  readonly ".ogg": readonly ["audio/ogg", "application/ogg"];
  readonly ".m4a": readonly ["audio/mp4", "audio/x-m4a", "audio/m4a"];
  readonly ".aac": readonly ["audio/aac", "audio/x-aac"];
  readonly ".pdf": readonly ["application/pdf"];
  readonly ".zip": readonly [
    "application/zip",
    "application/x-zip-compressed",
    "multipart/x-zip",
    "application/octet-stream",
  ];
  readonly ".docx": readonly [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
  ];
  readonly ".xlsx": readonly [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
  ];
  readonly ".pptx": readonly [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/zip",
  ];
  readonly ".doc": readonly ["application/msword"];
  readonly ".xls": readonly ["application/vnd.ms-excel"];
  readonly ".ppt": readonly ["application/vnd.ms-powerpoint"];
  readonly ".txt": readonly ["text/plain"];
  readonly ".csv": readonly ["text/csv", "application/csv", "text/plain"];
};

export type AllowedAttachmentExtension =
  keyof typeof ATTACHMENT_ACCEPTED_MIMES_BY_EXTENSION;

export declare const ATTACHMENT_ALLOWED_EXTENSIONS: readonly string[];
export declare const DANGEROUS_OR_KNOWN_EXTENSIONS_LIST: readonly string[];

export declare const GROUP_NAME_MIN_LENGTH: 3;
export declare const GROUP_NAME_MAX_LENGTH: 100;
export declare const GROUP_DESCRIPTION_MAX_LENGTH: 500;
export declare const GROUP_MAX_PARTICIPANTS: 100;

export declare const REPORT_REASON_MIN_LENGTH: 3;
export declare const REPORT_REASON_MAX_LENGTH: 500;

export declare const USER_SEARCH_MIN_LENGTH: 2;
export declare const USER_SEARCH_MAX_LENGTH: 50;
