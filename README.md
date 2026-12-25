# Warren Charlie Companion

The app and the texts it searches.

588 stored files:

| Kind | Files | Folder |
|---|---:|---|
| Berkshire letters | 60 | library/berkshire-letters |
| Partnership letters | 33 | library/partnership |
| Annual meetings | 33 | library/meetings |
| Speeches | 20 | library/speeches |
| Interviews | 90 | library/interviews |
| Essays | 15 | library/essays |
| Memos | 29 | library/memos |
| YouTube captions | 308 | library/youtube-captions |

A YouTube caption is automatic and can mishear a word. This is not Warren Buffett, and it is not investment advice.

The partnership letters are in `library/partnership/`. An older GitHub path (`jayleecn/Warren-Buffett-Letters-1956-2025`) returns 404. The shelf now points here instead.

The app source is the rest of this repository. `src/data/talks/` is what the app searches.

## Run

```
npm install
npm run dev
```

## Cloudflare

This build is set up for the host that already serves the companion (`nitro` preset `vercel` in `vite.config.ts`). It is not a Cloudflare Workers build. Publishing it on Cloudflare needs a Cloudflare account and a different build target. Do not switch the preset in this repo if you still publish the companion from the existing host.
