import { useState, useEffect } from 'react';
import { HNStory, TrendingRepo } from '../types';
import { getLanguageColor } from '../utils/helpers';

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes TTL

function getFeedCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const { data, timestamp } = JSON.parse(raw);
    if (Date.now() - timestamp < CACHE_TTL_MS) {
      return data;
    }
  } catch {
    // Ignore cache read errors
  }
  return null;
}

function setFeedCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
  } catch {
    // Ignore cache write errors
  }
}

export function useFetchFeeds(language: string = 'all') {
  const [hnStories, setHnStories] = useState<HNStory[]>(() => {
    return getFeedCache<HNStory[]>('devtab_hn_cache') || [];
  });

  const [githubRepos, setGithubRepos] = useState<TrendingRepo[]>(() => {
    return getFeedCache<TrendingRepo[]>(`devtab_gh_cache_${language}`) || [];
  });

  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    async function fetchHackerNews() {
      const cached = getFeedCache<HNStory[]>('devtab_hn_cache');
      if (cached) {
        if (isMounted) setHnStories(cached);
        return;
      }

      try {
        const res = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
        if (!res.ok) return;
        const ids: number[] = await res.json();
        const topIds = ids.slice(0, 6);

        const storyPromises = topIds.map(async (id) => {
          const itemRes = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
          return itemRes.json();
        });

        const fetchedStories = await Promise.all(storyPromises);
        if (isMounted && fetchedStories.length > 0) {
          const formatted: HNStory[] = fetchedStories.map((item) => ({
            id: item.id,
            title: item.title,
            url: item.url || `https://news.ycombinator.com/item?id=${item.id}`,
            score: item.score || 0,
            by: item.by || 'anonymous',
            commentsCount: item.descendants || 0,
            time: item.time || Date.now() / 1000,
          }));
          setHnStories(formatted);
          setFeedCache('devtab_hn_cache', formatted);
        }
      } catch (err) {
        console.warn('Failed to fetch live HN stories, using cached:', err);
      }
    }

    async function fetchGitHubTrending() {
      const cacheKey = `devtab_gh_cache_${language}`;
      const cached = getFeedCache<TrendingRepo[]>(cacheKey);
      if (cached) {
        if (isMounted) {
          setGithubRepos(cached);
          setLoading(false);
        }
        return;
      }

      try {
        setLoading(true);
        // Build GitHub search query
        const dateThreeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        let langQuery = language !== 'all' ? `+language:${language}` : '';
        const url = `https://api.github.com/search/repositories?q=created:>${dateThreeMonthsAgo}${langQuery}&sort=stars&order=desc&per_page=6`;

        const res = await fetch(url);
        if (!res.ok) throw new Error('GitHub API rate limited');
        const data = await res.json();

        if (isMounted && data.items && data.items.length > 0) {
          const formatted: TrendingRepo[] = data.items.map((item: any) => ({
            owner: item.owner.login,
            name: item.name,
            description: item.description || 'No description provided.',
            language: item.language || 'Code',
            languageColor: getLanguageColor(item.language),
            stars: item.stargazers_count,
            forks: item.forks_count,
            url: item.html_url,
          }));
          setGithubRepos(formatted);
          setFeedCache(cacheKey, formatted);
        }
      } catch (err) {
        console.warn('GitHub API fetch fallback:', err);
        if (isMounted) setGithubRepos([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchHackerNews();
    fetchGitHubTrending();

    return () => {
      isMounted = false;
    };
  }, [language]);

  return { hnStories, githubRepos, loading };
}



