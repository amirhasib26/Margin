export const DOC_TYPES = {
  lecture_notes: 'Lecture notes', summary: 'Summary', question_bank: 'Question bank', lab_report: 'Lab report',
  assignment: 'Assignment', slides: 'Slides', book_notes: 'Book notes', other: 'Other',
} as const;
export const TERMS: Record<string, string> = {
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`semester_${i + 1}`, `Semester ${i + 1}`])),
  spring: 'Spring', summer: 'Summer', fall: 'Fall', annual: 'Annual / yearly',
};
export const LANGUAGES = { en: 'English', bn: 'Bangla', mixed: 'Bangla and English', other: 'Other' } as const;
export const VISIBILITY = {
  public: 'Public: listed in search for everyone',
  unlisted: 'Unlisted: only people with the link',
  private: 'Private: only you',
} as const;
export const SORTS = { relevance: 'Best match', newest: 'Newest', downloads: 'Most downloaded', rating: 'Highest rated', popular: 'Most popular' } as const;
export const REPORT_REASONS = {
  copyright: 'Copyright: shared without permission', inappropriate: 'Inappropriate or harmful', spam: 'Spam or advertising',
  wrong_info: 'Seriously inaccurate or mislabelled', other: 'Something else',
} as const;

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_THUMB_BYTES = 500 * 1024;
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const FILE_TYPES: Record<string, { ext: string; label: string }> = {
  'application/pdf': { ext: 'pdf', label: 'PDF' },
  'image/png': { ext: 'png', label: 'PNG' },
  'image/jpeg': { ext: 'jpg', label: 'JPEG' },
  'image/webp': { ext: 'webp', label: 'WEBP' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { ext: 'docx', label: 'DOCX' },
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': { ext: 'pptx', label: 'PPTX' },
};
export const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.docx,.pptx';
export const PAGE_SIZE = 12;
