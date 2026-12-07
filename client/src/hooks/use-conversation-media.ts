import { useInfiniteQuery } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import {
  getConversationMedia,
  type ConversationMediaKind,
  type GetConversationMediaResponse,
} from "@/api/methods/messages";

export function useConversationMedia(
  conversationId: string,
  kind: ConversationMediaKind,
  limit: number = 6,
  enabled: boolean = true
) {
  return useInfiniteQuery<GetConversationMediaResponse, AxiosError>({
    queryKey: ["conversation-media", conversationId, kind, limit],
    queryFn: ({ pageParam }) =>
      getConversationMedia(conversationId, {
        kind,
        limit,
        cursor: pageParam as string | undefined,
      }),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) =>
      lastPage.data?.hasMore ? (lastPage.data.nextCursor ?? undefined) : undefined,
    enabled: Boolean(conversationId) && enabled,
    staleTime: 10_000,
    refetchOnMount: "always",
  });
}
