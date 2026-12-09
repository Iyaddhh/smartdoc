export interface UploadPreview {
  thumbnail?: string;
  thumbnails?: string[];
  total_pages?: number;
}

export type FileSelectionResult = void | boolean | { preview: UploadPreview | null };
