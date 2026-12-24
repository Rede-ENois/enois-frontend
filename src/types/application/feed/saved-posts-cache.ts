import type { InfiniteData } from "@tanstack/react-query";

import type { PageResponse } from "@/types/application/api/page-response";
import type { PostView } from "@/types/application/feed/post-view";

/** O formato real do cache de salvos: páginas do cursor, não uma `PageResponse` solta. */
export type SavedPostsCache = InfiniteData<PageResponse<PostView>, string | null>;
