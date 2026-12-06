# Cinematic preview release checklist

Static review, 2026-12-06. Preview entry in index.html and module reference in academy-3d-preview.html confirmed. Three.js pinned to 0.170.0 via CDN. CSS fallback and reduced-motion handling present. No production deployment or browser test performed.

## Before release
- Open preview on Android Chrome and desktop Chrome/Firefox; test scroll, resize, touch, theme, keyboard, reduced motion and CDN blocked.
- Check WebGL context loss fallback, no console errors, no clipped text, all five subject routes and report localStorage.
- Measure loading and frame performance on a low-end phone.
- Keep existing index and learning routes intact. Do not merge main without owner approval.
- Rollback: remove optional module script from academy-3d-preview.html; CSS scene remains. If necessary remove preview entry link from index.html.
- Higgsfield generation not included; visual scene is procedural Three.js.
