# Performance, caching and invalidation

The application uses HTTP response caching, content-addressed static assets, offline Cache Storage and negotiated response compression. The policies are deliberately scoped to public data and immutable build products.

## HTTP caching policy

| Resource | HTTP policy | Invalidation |
|---|---|---|
| Fingerprinted Vite JS/CSS/fonts under `/assets` | `public, max-age=31536000, immutable` | A content change produces a new hashed asset URL with the next optimized build. |
| `GET /api/exercises` | `public, max-age=0, must-revalidate`, weak ETag, `Vary: Accept-Encoding` | Catalog edits are version-checked and a changed representation produces a new ETag. Existing validators return the new response after an edit; unchanged data returns 304. |
| `/sitemap.xml` | Revalidation with an ETag | Route list comes from the current catalog and metadata. |
| Local WebP, MP4 and other unversioned public assets | Revalidation through static file validators | File updates change the validators. MP4 supports byte-range requests. |
| `/sw.js` and standalone offline page | `no-cache` | Revalidated on subsequent requests. The service-worker revision also changes whenever the fallback assets change. |
| Public HTML | `private, no-store` | Fresh HTML, canonical metadata and CSP nonce per request. |
| Session, workspace and other private APIs | `private, no-store` | Network-only. No shared caching or offline storage. |

Catalog persistence uses a monotonically increasing document version and atomic conditional replacement. There is no long-lived in-process copy of the catalog that can retain stale administrator edits. The frontend explicitly revalidates catalog requests.

## Offline invalidation

```mermaid
flowchart TD
    BUILD["Server reads worker + offline HTML + CSS + favicon"] --> H["SHA-256 revision"]
    H --> SW["Service-worker source contains new cache version"]
    SW --> I["Install downloads offline assets with cache reload"]
    I --> A["Activate and remove superseded offline caches"]
    A --> N["Network-first navigation"]
    N -->|"Network unavailable"| O["Offline fallback from active revision"]
    N -->|"Network available"| P["Fresh application response"]
```

Only `/offline.html`, `/offline.css` and `/favicon.svg` are stored by the service worker. Installation reloads the assets and activation removes outdated Trainrung offline caches. Its scope excludes account data, user records and dynamic API responses. Content changes alter the worker source and trigger the browser's update lifecycle.

## Compression

Express compression negotiates gzip, Brotli (`br`), deflate or identity based on the client's Accept-Encoding header and response MIME type/size. Text responses that meet the threshold are eligible. Already compressed images and videos are served directly. Private APIs skip compression to reduce cross-response disclosure risk, and incoming compressed JSON requests are rejected before processing. Relevant public representations include `Vary: Accept-Encoding`.

Measured on the running local preview, the twelve-item public exercise catalog returned these response-body sizes:

| Requested encoding | Delivered encoding | Wire body bytes |
|---|---|---:|
| identity | identity | 2,301 |
| gzip | gzip | 767 |
| br | br | 762 |
| unchanged ETag | identity, HTTP 304 | 0 |

These values describe the measured default catalog snapshot. They exclude protocol overhead and do not represent a production load benchmark. The test suite verifies negotiated gzip/Brotli, content equivalence after decoding, conditional catalog revalidation before and after a catalog edit, immutable asset headers and the revisioned service-worker cache.

[Express compression middleware documentation](https://expressjs.com/en/resources/middleware/compression/)

## Media and operational performance

Exercise videos are 1280×720 H.264 MP4 with fast-start metadata, locally hosted posters, English WebVTT captions and on-demand loading. Browsing the catalog loads images while individual video playback sends byte ranges. The twelve clips total approximately 3.1 MB.

Production additionally requires a patched Node.js runtime, HTTPS reverse proxy, verified proxy configuration, secure provider credentials, MongoDB and upstream denial-of-service controls. CDN and WAF policies must preserve the application's cache restrictions and response negotiation. Throughput, latency percentiles, stress/soak results and disaster recovery remain deployment verification gates.

[Architecture](ARCHITECTURE.md) · [Security](SECURITY-ENGINEERING.md) · [Verification](QUALITY.md)
