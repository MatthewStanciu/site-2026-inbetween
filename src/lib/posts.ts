import { getCollection, type CollectionEntry } from 'astro:content';

type Post = CollectionEntry<'writing'>;

export interface PostGroup {
  post: Post;
  addendums: PostGroup[];
}

export async function getPosts(includeDrafts = false) {
  const posts = await getCollection('writing');
  const byId = new Map(posts.map((post) => [post.id, post]));
  const checked = new Set<string>();
  const visiting = new Set<string>();

  function validateParent(post: Post) {
    if (visiting.has(post.id))
      throw new Error(`Circular addendum parent reference at "${post.id}".`);
    if (checked.has(post.id)) return;
    visiting.add(post.id);
    if (post.data.parent) {
      const parent = byId.get(post.data.parent.id);
      if (!parent)
        throw new Error(`Parent post "${post.data.parent.id}" for "${post.id}" does not exist.`);
      validateParent(parent);
    }
    visiting.delete(post.id);
    checked.add(post.id);
  }

  for (const post of posts) validateParent(post);

  return posts
    .filter((post) => {
      if (includeDrafts) return true;
      let current: Post | undefined = post;
      while (current) {
        if (current.data.draft) return false;
        current = current.data.parent ? byId.get(current.data.parent.id) : undefined;
      }
      return true;
    })
    .sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export async function getPostGroups(includeDrafts = false) {
  const posts = await getPosts(includeDrafts);
  const groups = new Map<string, PostGroup>(
    posts.map((post) => [post.id, { post, addendums: [] }]),
  );
  const roots: PostGroup[] = [];

  for (const post of posts) {
    const group = groups.get(post.id)!;
    const parent = post.data.parent ? groups.get(post.data.parent.id) : undefined;
    if (parent) parent.addendums.push(group);
    else roots.push(group);
  }

  for (const group of groups.values()) {
    group.addendums.sort((a, b) => a.post.data.pubDate.valueOf() - b.post.data.pubDate.valueOf());
  }
  return roots;
}

export function formatDate(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
