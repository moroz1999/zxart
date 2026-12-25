export interface CommentAuthorDto {
  name: string;
  url?: string;
  badges: string[];
}

export interface CommentTargetDto {
  title: string;
  url: string;
  type: string;
  imageUrl?: string;
  authorName?: string;
}

export interface CommentDto {
  id: number;
  author: CommentAuthorDto | null;
  date: string;
  content: string;
  originalContent: string;
  translated: string;
  canEdit: boolean;
  canDelete: boolean;
  canRetranslate: boolean;
  /** Whether the corrections it asks for are made; null when the user may not mark it. */
  handled: boolean | null;
  target?: CommentTargetDto;
  parentId?: number;
  children: CommentDto[];
}

export interface CommentsListDto {
  comments: CommentDto[];
  currentPage: number;
  pagesAmount: number;
  totalCount: number;
}
