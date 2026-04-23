---
composedFrom:
- routing
description: Manage SEO, meta tags, structured data, and social previews
  in React web applications.
level: molecule
name: react-seo-metadata
---

# SEO & Metadata

## Scope

Managing search engine optimization (SEO) and metadata in React web
applications.

Covers: - Document title management - Meta description - OpenGraph and
Twitter cards - Canonical URLs - Structured data (JSON-LD) - Robots
directives - SPA vs SSR considerations

SEO must be deterministic and consistent across routes.

------------------------------------------------------------------------

## Signals

-   Creating new routes or pages
-   Adding blog, marketing, or public-facing content
-   Implementing dynamic content pages
-   Preparing for production deployment
-   Social sharing previews appear incorrect
-   Search engines index wrong or duplicate URLs

------------------------------------------------------------------------

## Rules

1.  Every route must define a unique `<title>`.
2.  Every public page must define a meta description.
3.  Canonical URL must be defined for indexable pages.
4.  Use OpenGraph tags for share previews.
5.  Use Twitter card metadata when relevant.
6.  Structured data must follow schema.org standards.
7.  Avoid duplicate titles and descriptions across routes.
8.  Do not hardcode production URLs in development.
9.  Ensure robots directives are correct for environment.
10. Validate metadata using external tools before release.

------------------------------------------------------------------------

## Patterns

``` tsx
import { Helmet } from "react-helmet-async";

<Helmet>
  <title>User Profile | MyApp</title>
  <meta name="description" content="View and manage your profile settings." />
  <link rel="canonical" href="https://example.com/profile" />
</Helmet>
```

``` html
<meta property="og:title" content="User Profile | MyApp" />
<meta property="og:description" content="View and manage your profile settings." />
<meta property="og:type" content="website" />
```

``` html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "My Article Title"
}
</script>
```

------------------------------------------------------------------------

## Anti-Patterns

-   ❌ Same `<title>` across all pages → ✅ Unique per route
-   ❌ Missing meta description → ✅ Always define description
-   ❌ Hardcoded localhost canonical URL → ✅ Environment-aware URLs
-   ❌ Ignoring OpenGraph tags → ✅ Define social metadata
-   ❌ Duplicate canonical links → ✅ Single canonical per page

------------------------------------------------------------------------

## SEO Checklist

1.  **Is title unique and descriptive?**
2.  **Is meta description meaningful and concise?**
3.  **Is canonical URL correct?**
4.  **Are OpenGraph tags present?**
5.  **Is structured data valid JSON-LD?**
6.  **Are staging pages blocked from indexing?**
7.  **Does page render correctly for crawlers?**
8.  **Have social preview validators been tested?**

------------------------------------------------------------------------
