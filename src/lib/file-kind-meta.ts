import {
  Archive,
  Braces,
  File as FileIcon,
  FileArchive,
  FileCode,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Table2,
  type LucideIcon,
} from "lucide-react";
import type { FileKind } from "@/lib/storage";

/**
 * One picture per file type, shared by Drive, shared files and the uploader
 * (design elevation WP-05). Client-safe: icons and a type import only.
 */
export const FILE_KIND_ICONS = {
  code: FileCode2,
  text: FileText,
  data: Table2,
  doc: FileText,
  image: ImageIcon,
  archive: Archive,
  other: Braces,
} satisfies Record<FileKind, LucideIcon>;

/** The icon for a stored file's kind; an unknown kind gets the generic one. */
export function fileKindIcon(kind: string): LucideIcon {
  return (FILE_KIND_ICONS as Record<string, LucideIcon>)[kind] ?? FILE_KIND_ICONS.other;
}

const EXTENSION_ICONS: [RegExp, LucideIcon][] = [
  [/^(png|jpe?g|gif|webp|bmp|svg|ico|tiff?|heic)$/, FileImage],
  [/^(py|ipynb|js|ts|html?|css|json|xml|ya?ml|sql|sh|c|cpp|java|md)$/, FileCode],
  [/^(csv|xlsx?|xlsm|ods|tsv)$/, FileSpreadsheet],
  [/^(zip|rar|7z|tar|gz|bz2)$/, FileArchive],
  [/^(txt|pdf|docx?|docm|odt|rtf|pptx?|pptm)$/, FileText],
];

/** The icon for a file not yet stored, from its extension (without the dot). */
export function fileExtensionIcon(extension: string): LucideIcon {
  return EXTENSION_ICONS.find(([pattern]) => pattern.test(extension.toLowerCase()))?.[1] ?? FileIcon;
}
