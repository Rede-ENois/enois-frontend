import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { texts } from "@/texts";
import { LoadingState } from "@rede-enois/design-system/ui";
import { FileQuestion, TriangleAlert } from "lucide-react";

import { blogsApi } from "@/lib/api/blogs";
import { requireAuth } from "@/lib/require-auth";
import { isNotFoundError } from "@/lib/route-not-found";

import { AppContainer } from "@/components/app-container";
import { BlogPostEditor } from "@/components/blog/blog-post-editor";
import { RouteFallbackView } from "@/components/design-system/route-fallback-view";

export const Route = createFileRoute("/blog/post/$postId")({
  beforeLoad: requireAuth,
  head: () => ({ meta: [{ title: texts.blog.editor.editPost }] }),
  component: EditBlogPost,
});

/** Editar um post do próprio blog, em tela cheia. O post vem do blog de quem está logado. */
function EditBlogPost() {
  const { postId } = Route.useParams();

  const {
    data: post,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["blog", "me", "post", postId],
    queryFn: async () => {
      const mine = await blogsApi.mine();
      if (!mine) return null;
      const blog = await blogsApi.get(mine.slug);
      return blog.items.find((item) => item.id === postId) ?? null;
    },
    retry: false,
  });

  const fallback = (missing: boolean) => (
    <AppContainer>
      <RouteFallbackView
        icon={missing ? FileQuestion : TriangleAlert}
        title={missing ? texts.blog.editor.postNotFound : texts.root.error.title}
        description={
          missing ? texts.blog.editor.postNotFoundDescription : texts.root.error.description
        }
        backHref="/blogs"
        backLabel={texts.blog.backToBlogs}
        retryLabel={missing ? undefined : texts.root.error.retry}
        onRetry={missing ? undefined : () => void refetch()}
      />
    </AppContainer>
  );

  if (isLoading) {
    return (
      <AppContainer>
        <LoadingState />
      </AppContainer>
    );
  }

  if (error) return fallback(isNotFoundError(error));

  if (!post) return fallback(true);

  return <BlogPostEditor post={post} />;
}
