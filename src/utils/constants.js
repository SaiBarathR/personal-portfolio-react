// noGrain text uses mix-blend-difference over this gradient, so keep those
// palettes away from mid-gray: dark sets stay below ~#4a4a4a and light sets
// above ~#d5d5d5. Grain mode uses solid text colors instead (halftone dither
// + difference blend speckles glyphs), so the grain palettes can sit midtone.
export const colorSets = {
    dark: {
        grain: {
            color1: '#0d0d0d',
            color2: '#6e706e',
            color3: '#141414'
        },
        noGrain: {
            color1: '#000000',
            color2: '#2b2b2b',
            color3: '#2b2b2b'
        }
    },
    light: {
        grain: {
            color1: '#dedada',
            color2: '#ffffff',
            color3: '#efecec'
        },
        noGrain: {
            color1: '#a1a1a1',
            color2: '#e6e6e6',
            color3: '#e6e6e6'
        }
    }
};

// What ShaderBackdrop paints while the animated background is not on screen:
// before it has loaded, without WebGL, or while its context is lost. Sampled
// from frozen frames of the wave above at 1280x720; it runs dark to light from
// the top-right corner. Grain mode's halftone can't be drawn in CSS, so those
// are plain gradients of the same tones. Retune these if the background changes.
export const staticBackdrops = {
    dark: {
        grain: 'linear-gradient(to bottom left, #000000 0%, #030303 45%, #080808 70%, #111111 100%)',
        noGrain: 'linear-gradient(to bottom left, #000000 0%, #060606 25%, #121212 50%, #181818 75%, #1d1d1d 100%)',
    },
    light: {
        grain: 'linear-gradient(to bottom left, #d3c9c8 0%, #e8e2e1 25%, #f6f4f4 50%, #fefdfd 75%, #ffffff 85%)',
        noGrain: 'linear-gradient(to bottom left, #878787 0%, #979797 25%, #aaaaaa 50%, #b4b4b4 75%, #bbbbbb 100%)',
    },
};

export const reposToDisplay = [
    850305416, // Chakra UI Table Library
    857218219, // React Audio Waveform Library
    686862221, // Manga Harbor
    694600043, // Manga Harbor Server    
    734638660, // login page with jwt auth one tap sign in 
    734634753, // jwt login node service     
    674356280, // Image To Render Model    
    573914443, // MahaShipping Web App
    666624022, // Reusable-Table
    668098895, // Comments System
    732920115, // Gemini Bot
    662942402, // Email Newsletter NodesJs Postgresql    
    662985475, // Personal Portfolio Basic Next Js    
    634502967, // Service Worker Starter Code
    663978008, // React Reusable Components  
    820775230, // Power Mode Switcher
];
export const repositories = [
    {
        "id": 668098895,
        "node_id": "R_kgDOJ9JhTw",
        "name": "Comments-System",
        "full_name": "SaiBarathR/Comments-System",
        "private": false,
        "owner": {
            "login": "SaiBarathR",
            "id": 58382813,
            "node_id": "MDQ6VXNlcjU4MzgyODEz",
            "avatar_url": "https://avatars.githubusercontent.com/u/58382813?v=4",
            "gravatar_id": "",
            "url": "https://api.github.com/users/SaiBarathR",
            "html_url": "https://github.com/SaiBarathR",
            "followers_url": "https://api.github.com/users/SaiBarathR/followers",
            "following_url": "https://api.github.com/users/SaiBarathR/following{/other_user}",
            "gists_url": "https://api.github.com/users/SaiBarathR/gists{/gist_id}",
            "starred_url": "https://api.github.com/users/SaiBarathR/starred{/owner}{/repo}",
            "subscriptions_url": "https://api.github.com/users/SaiBarathR/subscriptions",
            "organizations_url": "https://api.github.com/users/SaiBarathR/orgs",
            "repos_url": "https://api.github.com/users/SaiBarathR/repos",
            "events_url": "https://api.github.com/users/SaiBarathR/events{/privacy}",
            "received_events_url": "https://api.github.com/users/SaiBarathR/received_events",
            "type": "User",
            "site_admin": false
        },
        "html_url": "https://github.com/SaiBarathR/Comments-System",
        "description": "Multi-level comments handling using react component with tailwind css and tree data structure",
        "fork": false,
        "url": "https://api.github.com/repos/SaiBarathR/Comments-System",
        "forks_url": "https://api.github.com/repos/SaiBarathR/Comments-System/forks",
        "keys_url": "https://api.github.com/repos/SaiBarathR/Comments-System/keys{/key_id}",
        "collaborators_url": "https://api.github.com/repos/SaiBarathR/Comments-System/collaborators{/collaborator}",
        "teams_url": "https://api.github.com/repos/SaiBarathR/Comments-System/teams",
        "hooks_url": "https://api.github.com/repos/SaiBarathR/Comments-System/hooks",
        "issue_events_url": "https://api.github.com/repos/SaiBarathR/Comments-System/issues/events{/number}",
        "events_url": "https://api.github.com/repos/SaiBarathR/Comments-System/events",
        "assignees_url": "https://api.github.com/repos/SaiBarathR/Comments-System/assignees{/user}",
        "branches_url": "https://api.github.com/repos/SaiBarathR/Comments-System/branches{/branch}",
        "tags_url": "https://api.github.com/repos/SaiBarathR/Comments-System/tags",
        "blobs_url": "https://api.github.com/repos/SaiBarathR/Comments-System/git/blobs{/sha}",
        "git_tags_url": "https://api.github.com/repos/SaiBarathR/Comments-System/git/tags{/sha}",
        "git_refs_url": "https://api.github.com/repos/SaiBarathR/Comments-System/git/refs{/sha}",
        "trees_url": "https://api.github.com/repos/SaiBarathR/Comments-System/git/trees{/sha}",
        "statuses_url": "https://api.github.com/repos/SaiBarathR/Comments-System/statuses/{sha}",
        "languages_url": "https://api.github.com/repos/SaiBarathR/Comments-System/languages",
        "stargazers_url": "https://api.github.com/repos/SaiBarathR/Comments-System/stargazers",
        "contributors_url": "https://api.github.com/repos/SaiBarathR/Comments-System/contributors",
        "subscribers_url": "https://api.github.com/repos/SaiBarathR/Comments-System/subscribers",
        "subscription_url": "https://api.github.com/repos/SaiBarathR/Comments-System/subscription",
        "commits_url": "https://api.github.com/repos/SaiBarathR/Comments-System/commits{/sha}",
        "git_commits_url": "https://api.github.com/repos/SaiBarathR/Comments-System/git/commits{/sha}",
        "comments_url": "https://api.github.com/repos/SaiBarathR/Comments-System/comments{/number}",
        "issue_comment_url": "https://api.github.com/repos/SaiBarathR/Comments-System/issues/comments{/number}",
        "contents_url": "https://api.github.com/repos/SaiBarathR/Comments-System/contents/{+path}",
        "compare_url": "https://api.github.com/repos/SaiBarathR/Comments-System/compare/{base}...{head}",
        "merges_url": "https://api.github.com/repos/SaiBarathR/Comments-System/merges",
        "archive_url": "https://api.github.com/repos/SaiBarathR/Comments-System/{archive_format}{/ref}",
        "downloads_url": "https://api.github.com/repos/SaiBarathR/Comments-System/downloads",
        "issues_url": "https://api.github.com/repos/SaiBarathR/Comments-System/issues{/number}",
        "pulls_url": "https://api.github.com/repos/SaiBarathR/Comments-System/pulls{/number}",
        "milestones_url": "https://api.github.com/repos/SaiBarathR/Comments-System/milestones{/number}",
        "notifications_url": "https://api.github.com/repos/SaiBarathR/Comments-System/notifications{?since,all,participating}",
        "labels_url": "https://api.github.com/repos/SaiBarathR/Comments-System/labels{/name}",
        "releases_url": "https://api.github.com/repos/SaiBarathR/Comments-System/releases{/id}",
        "deployments_url": "https://api.github.com/repos/SaiBarathR/Comments-System/deployments",
        "created_at": "2023-07-19T03:01:17Z",
        "updated_at": "2023-12-21T12:21:12Z",
        "pushed_at": "2023-12-26T05:56:13Z",
        "git_url": "git://github.com/SaiBarathR/Comments-System.git",
        "ssh_url": "git@github.com:SaiBarathR/Comments-System.git",
        "clone_url": "https://github.com/SaiBarathR/Comments-System.git",
        "svn_url": "https://github.com/SaiBarathR/Comments-System",
        "homepage": "https://saibarathr.github.io/Comments-System/",
        "size": 812,
        "stargazers_count": 0,
        "watchers_count": 0,
        "language": "JavaScript",
        "has_issues": true,
        "has_projects": true,
        "has_downloads": true,
        "has_wiki": true,
        "has_pages": true,
        "has_discussions": false,
        "forks_count": 0,
        "mirror_url": null,
        "archived": false,
        "disabled": false,
        "open_issues_count": 0,
        "license": {
            "key": "mit",
            "name": "MIT License",
            "spdx_id": "MIT",
            "url": "https://api.github.com/licenses/mit",
            "node_id": "MDc6TGljZW5zZTEz"
        },
        "allow_forking": true,
        "is_template": false,
        "web_commit_signoff_required": false,
        "topics": [
            "data-structures",
            "reactjs",
            "tailwindcss"
        ],
        "visibility": "public",
        "forks": 0,
        "open_issues": 0,
        "watchers": 0,
        "default_branch": "main",
        "permissions": {
            "admin": true,
            "maintain": true,
            "push": true,
            "triage": true,
            "pull": true
        }
    },
]
