/**
 * Single shared source of truth for attachment upload limits, accepted MIME types
 * and extensions, dangerous intermediate extension lists, and shared chat input bounds.
 * Consumed directly by both backend middleware/schemas and client UI/tests.
 */

export const ATTACHMENT_MAX_FILES = 10;
export const DEFAULT_MAX_FILE_SIZE_MB = 25;
export const AVATAR_MAX_FILE_SIZE_MB = 5;

export const AVATAR_ACCEPTED_MIMES_BY_EXTENSION = {
  ".jpg": ["image/jpeg", "image/jpg"],
  ".jpeg": ["image/jpeg", "image/jpg"],
  ".png": ["image/png"],
  ".webp": ["image/webp"],
};

export const ATTACHMENT_ACCEPTED_MIMES_BY_EXTENSION = {
  ...AVATAR_ACCEPTED_MIMES_BY_EXTENSION,
  ".gif": ["image/gif"],
  ".avif": ["image/avif"],
  ".mp4": ["video/mp4"],
  ".mov": ["video/quicktime"],
  ".webm": ["video/webm", "audio/webm"],
  ".mkv": [
    "video/x-matroska",
    "video/matroska",
    "application/octet-stream",
  ],
  ".mp3": ["audio/mpeg", "audio/mp3"],
  ".wav": ["audio/wav", "audio/x-wav", "audio/wave", "audio/vnd.wave"],
  ".ogg": ["audio/ogg", "application/ogg"],
  ".m4a": ["audio/mp4", "audio/x-m4a", "audio/m4a"],
  ".aac": ["audio/aac", "audio/x-aac"],
  ".pdf": ["application/pdf"],
  ".zip": [
    "application/zip",
    "application/x-zip-compressed",
    "multipart/x-zip",
    "application/octet-stream",
  ],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
  ],
  ".xlsx": [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
  ],
  ".pptx": [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/zip",
  ],
  ".doc": ["application/msword"],
  ".xls": ["application/vnd.ms-excel"],
  ".ppt": ["application/vnd.ms-powerpoint"],
  ".txt": ["text/plain"],
  ".csv": ["text/csv", "application/csv", "text/plain"],
};

export const ATTACHMENT_ALLOWED_EXTENSIONS = Object.keys(
  ATTACHMENT_ACCEPTED_MIMES_BY_EXTENSION,
);

export const DANGEROUS_OR_KNOWN_EXTENSIONS_LIST = [
  "exe",
  "dll",
  "bat",
  "cmd",
  "com",
  "msi",
  "scr",
  "pif",
  "vbs",
  "vbe",
  "js",
  "mjs",
  "cjs",
  "jsx",
  "ts",
  "tsx",
  "wsf",
  "wsh",
  "ps1",
  "sh",
  "bash",
  "zsh",
  "php",
  "phtml",
  "py",
  "rb",
  "pl",
  "cgi",
  "jsp",
  "asp",
  "aspx",
  "htm",
  "html",
  "xhtml",
  "svg",
  "svgz",
  "xml",
  "swf",
  "jar",
  "apk",
  "dmg",
  "iso",
  "app",
  "lnk",
  "tar",
  "gz",
  "bz2",
  "7z",
  "rar",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "avif",
  "mp4",
  "mov",
  "webm",
  "mkv",
  "mp3",
  "wav",
  "ogg",
  "m4a",
  "aac",
  "pdf",
  "zip",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "txt",
  "csv",
];

export const GROUP_NAME_MIN_LENGTH = 3;
export const GROUP_NAME_MAX_LENGTH = 100;
export const GROUP_DESCRIPTION_MAX_LENGTH = 500;
export const GROUP_MAX_PARTICIPANTS = 100;

export const REPORT_REASON_MIN_LENGTH = 3;
export const REPORT_REASON_MAX_LENGTH = 500;

export const USER_SEARCH_MIN_LENGTH = 2;
export const USER_SEARCH_MAX_LENGTH = 50;
