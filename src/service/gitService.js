import { gitConfig } from "../utils/config";

// Talks to the Netlify function in netlify/functions/github.js, which holds
// the GitHub token server-side and masks anything private.
const GitService = (function () {
    const proxyUrl = gitConfig.gitProxyUrl;
    const username = gitConfig.gitUserName;

    var service = {};

    service.username = username;

    const request = async function (query) {
        const response = await fetch(`${proxyUrl}?${query}`);
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data?.message || "GitHub request failed");
        }
        return data;
    };

    // The same query within a minute reuses the same request, so revisiting
    // Projects or Activity is instant. Callers only read the data, never
    // change it. A failed request is forgotten at once, so a retry refetches.
    const MEMO_MS = 60 * 1000;
    const memo = new Map();

    service.get = function (op, params = {}) {
        const query = new URLSearchParams({ op, ...params }).toString();
        const cached = memo.get(query);
        if (cached && Date.now() - cached.time < MEMO_MS) return cached.promise;

        const promise = request(query);
        const entry = { promise, time: Date.now() };
        memo.set(query, entry);
        promise.catch(() => {
            if (memo.get(query) === entry) memo.delete(query);
        });
        return promise;
    };

    service.getRepos = function () {
        return service.get("repos");
    };

    service.getUserEventsPages = async function (pages = 3, { publicOnly = false } = {}) {
        try {
            return await service.get("events", { pages, ...(publicOnly && { public: 1 }) });
        } catch (error) {
            console.log(error);
            return [];
        }
    };

    service.getContributions = function (year, { withPreviousYear = false } = {}) {
        return service.get("contributions", {
            year,
            ...(withPreviousYear && { previousYear: 1 }),
        });
    };

    return service;
})();

export default GitService;
