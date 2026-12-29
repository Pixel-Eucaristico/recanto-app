'use client';

import { useCallback, useEffect, useState } from 'react';
import { communityService } from '@/application/community/CommunityService';
import { communityPostRepository } from '@/infrastructure/community/CommunityPostRepository';
import { CommunityPost, CommunityReply } from '@/domain/community/types';

export function useCommunityPost(
  postId: string | null,
  deps: {
    postRepo?: Pick<typeof communityPostRepository, 'get'>;
    service?: Pick<typeof communityService, 'listReplies'>;
  } = {},
) {
  const postRepo = deps.postRepo ?? communityPostRepository;
  const service = deps.service ?? communityService;
  const [post, setPost] = useState<CommunityPost | null>(null);
  const [replies, setReplies] = useState<CommunityReply[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!postId) {
      setPost(null);
      setReplies([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [p, r] = await Promise.all([postRepo.get(postId), service.listReplies(postId)]);
      setPost(p);
      setReplies(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [postId, postRepo, service]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { post, replies, loading, error, reload };
}
