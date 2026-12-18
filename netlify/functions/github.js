/* eslint-env node */
import { gitConfig } from "../../src/utils/config.js";

// Server-side GitHub proxy. The token never reaches the browser, so it may
// read private repositories — everything private is masked before responding.

const PRIVATE_REPO_LABEL = "Private repository";
const FIRST_YEAR = 2008;

const baseUrl = gitConfig.gitBaseUrl;
const username = gitConfig.gitUserName;

// Every accepted URL is canonical, so callers can't mint fresh cache keys
// (and fresh GitHub calls) by varying or padding the query string.
const PARAMS = {
    contributions: { year: /^\d{4}$/, previousYear: /^1$/ },
    events: { pages: /^[1-3]$/, public: /^1$/ },
    repos: {},
};

const isCanonical = (params) => {
    const allowed = PARAMS[params.get("op")];
    if (!allowed) return false;
    const keys = [...params.keys()];
    return (
        new Set(keys).size === keys.length &&
        keys.every((key) => key === "op" || allowed[key]?.test(params.get(key)))
    );
};

// `durable` shares one cached copy across every Netlify edge node, and
// stale-while-revalidate answers from it at once while refreshing in the
// background, so almost no visitor waits on GitHub.
const CDN_CACHE = {
    // Current year, events and repos: may change at any time.
    fresh: "public, durable, max-age=600, stale-while-revalidate=86400",
    // A past year's contributions no longer change.
    settled: "public, durable, max-age=86400, stale-while-revalidate=604800",
};

const json = (body, status = 200, cdnCache = CDN_CACHE.fresh) =>
    new Response(JSON.stringify(body), {
        status,
        headers: {
            "Content-Type": "application/json",
            ...(status === 200
                ? {
                      "Cache-Control": "public, max-age=60, stale-while-revalidate=600",
                      "Netlify-CDN-Cache-Control": cdnCache,
                  }
                : { "Cache-Control": "no-store" }),
        },
    });

const github = async (path, init = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {
        ...init,
        headers: {
            "X-GitHub-Api-Version": "2022-11-28",
            Accept: "application/vnd.github+json",
            Authorization: `token ${process.env.GIT_PERSONAL_KEY}`,
            ...init.headers,
        },
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data?.message || `GitHub responded ${response.status}`);
    }
    return data;
};

const calendarDays = (extra = "") => `
            contributionCalendar {
              totalContributions
              weeks {
                contributionDays {
                  contributionCount
                  date
                  ${extra}
                }
              }
            }`;

const yearRange = (year) => ({
    from: `${year}-01-01T00:00:00Z`,
    to: `${year}-12-31T23:59:59Z`,
});

const REPO_BREAKDOWNS = [
    "commitContributionsByRepository",
    "pullRequestContributionsByRepository",
    "issueContributionsByRepository",
    "pullRequestReviewContributionsByRepository",
];

const maskPrivateRepos = (collection) => {
    REPO_BREAKDOWNS.forEach((key) => {
        collection[key] = (collection[key] || []).map((row) => ({
            contributions: row.contributions,
            repository: row.repository?.isPrivate
                ? { nameWithOwner: PRIVATE_REPO_LABEL, url: null }
                : {
                      nameWithOwner: row.repository?.nameWithOwner,
                      url: row.repository?.url,
                  },
        }));
    });
    return collection;
};

const getContributions = async (year, withPreviousYear) => {
    // Always a full calendar year; for the current year GitHub pads the
    // days that haven't happened yet with zero counts.
    const { from, to } = yearRange(year);
    // Previous year's days let a live streak run back past Jan 1.
    const previous = yearRange(year - 1);
    const previousYear = withPreviousYear
        ? `previousYear: contributionsCollection(from: "${previous.from}", to: "${previous.to}") {${calendarDays()}
          }`
        : "";
    const query = `
      query($username: String!, $from: DateTime!, $to: DateTime!) {
        user(login: $username) {
          createdAt
          ${previousYear}
          contributionsCollection(from: $from, to: $to) {
            totalCommitContributions
            totalPullRequestContributions
            totalIssueContributions
            totalPullRequestReviewContributions
            totalRepositoriesWithContributedCommits
            restrictedContributionsCount
            ${calendarDays("color weekday")}
            ${REPO_BREAKDOWNS.map(
                (key) => `${key}(maxRepositories: 25) {
              contributions { totalCount }
              repository { nameWithOwner url isPrivate }
            }`
            ).join("\n            ")}
          }
        }
      }
    `;
    const result = await github("/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables: { username, from, to } }),
    });
    if (result.errors?.length) {
        throw new Error(result.errors[0]?.message || "GitHub GraphQL error");
    }
    const collection = result.data?.user?.contributionsCollection;
    if (collection) maskPrivateRepos(collection);
    return result.data;
};

// Private events keep only what the timeline counts — no names, titles,
// branch refs or links.
const maskPrivateEvent = (event) => {
    const payload = event.payload || {};
    const pullRequest = payload.pull_request;
    return {
        id: event.id,
        type: event.type,
        public: false,
        created_at: event.created_at,
        repo: { name: PRIVATE_REPO_LABEL },
        payload: {
            action: payload.action,
            ref_type: payload.ref_type,
            size: payload.size ?? payload.commits?.length,
            pull_request: pullRequest
                ? { merged: pullRequest.merged, state: pullRequest.state }
                : undefined,
        },
    };
};

const getEvents = async (pages, publicOnly) => {
    // Authenticated as the user, the full feed includes private events too.
    const feed = publicOnly ? "events/public" : "events";
    const batches = await Promise.allSettled(
        Array.from({ length: pages }, (_, i) =>
            github(`/users/${username}/${feed}?per_page=30&page=${i + 1}`)
        )
    );
    // One failed page shouldn't discard the pages that did load.
    const loaded = batches.filter((batch) => batch.status === "fulfilled");
    if (!loaded.length) throw batches[0].reason;
    return loaded
        .flatMap((batch) => batch.value)
        .map((event) => (event.public === false ? maskPrivateEvent(event) : event));
};

const getRepos = async (perPage = 100, maxPages = 10) => {
    const all = [];
    for (let page = 1; page <= maxPages; page += 1) {
        const batch = await github(
            `/users/${username}/repos?per_page=${perPage}&page=${page}`
        );
        all.push(...batch);
        if (batch.length < perPage) break;
    }
    // The projects list stays public-only.
    return all
        .filter((repo) => !repo.private)
        .map((repo) => ({
            id: repo.id,
            name: repo.name,
            html_url: repo.html_url,
            homepage: repo.homepage,
            language: repo.language,
            topics: repo.topics,
            created_at: repo.created_at,
            updated_at: repo.updated_at,
            pushed_at: repo.pushed_at,
        }));
};

export default async (request) => {
    if (request.method !== "GET") return json({ message: "Method not allowed" }, 405);
    if (!process.env.GIT_PERSONAL_KEY) {
        console.error("GIT_PERSONAL_KEY is not set");
        return json({ message: "GitHub proxy is not configured" }, 500);
    }

    const params = new URL(request.url).searchParams;
    if (!isCanonical(params)) return json({ message: "Invalid request" }, 400);

    try {
        switch (params.get("op")) {
            case "contributions": {
                const year = Number(params.get("year"));
                const currentYear = new Date().getUTCFullYear();
                if (year < FIRST_YEAR || year > currentYear + 1) {
                    return json({ message: "Invalid year" }, 400);
                }
                return json(
                    await getContributions(year, params.has("previousYear")),
                    200,
                    year < currentYear ? CDN_CACHE.settled : CDN_CACHE.fresh
                );
            }
            case "events":
                return json(
                    await getEvents(Number(params.get("pages") || 1), params.has("public"))
                );
            default:
                return json(await getRepos());
        }
    } catch (error) {
        console.error(error);
        return json({ message: "GitHub request failed" }, 502);
    }
};
