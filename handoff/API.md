# TUMO Astana • Frontend handoff

Run Node 22+ from the backend project folder with `node backend/server.mjs`. No install. The local API and a small check page run at http://127.0.0.1:8787. Demo login is `zhasmin.utebaeva` with password `demo2018`.

1. Put your Vite app in its own folder, separate from private backend data. Never serve the project root as static files.
2. Copy `tumo-api.ts` into the frontend src folder. The paired `me.sample.json` is the exact student response for TA-2018. Use it for local development only. Do not fall back to it on auth failure.
3. Set these Vite options, preserving the original host. Open the frontend via 127.0.0.1.

```ts
server: {
  host: '127.0.0.1',
  proxy: {
    '/api': { target: 'http://127.0.0.1:8787', changeOrigin: false },
    '/maps': { target: 'http://127.0.0.1:8787', changeOrigin: false }
  }
}
```

4. At integration, copy the compiled frontend into project-root `dist/` so `dist/index.html` exists. The server will serve that build instead of the check page. Bundle fonts and images locally. Use browser history routing for /parent. No external scripts or inline scripts.

## Calls

| Client | Request | Success |
|---|---|---|
| tumo.login(username,password) | POST /api/login with JSON {username,password} | 200, HttpOnly cookie |
| tumo.searchStudents(query) | POST /api/students/search with JSON {query} | 200 {students: [{name,isFriend}]}, student session required, 1–80 characters, excludes self |
| tumo.me() | GET /api/me | 200 Dashboard |
| tumo.logout() | POST /api/logout | 200, session destroyed |
| tumo.createLink() | POST /api/parent-links | 201 {id,path,expiresAt} |
| tumo.links() | GET /api/parent-links | 200 {links:[{id,expiresAt}]} |
| tumo.revoke(id) | DELETE /api/parent-links/{id} | 200 |
| tumo.parent(token) | GET /api/parent/{token} | 200 ParentSummary |

- Send Content-Type application/json for every mutation. The client already does this. No learner ID is accepted from a caller. Only display dashboard data returned after successful authentication. Clear it on logout and on 401.
- On the student page copy `new URL(link.path, location.origin).href` immediately after creation. The path is returned only once. On /parent read `location.hash.slice(1)` and call tumo.parent(token) without requiring student login. Do not put tokens in local storage or logs. Anyone with the URL can read the limited summary until revocation, 24 hours or restart. 5 active links per learner, student sessions expire after 15 minutes of inactivity or 6 hours from login, whichever comes first. This local demo works on the same machine.
- Error objects contain an error code. Show a login prompt for 401 sign_in_required, invalid credentials for 401 invalid_credentials, retry after a minute on 429 try_later, a revoke prompt on 409 revoke_a_link_first and a generic unavailable message on 404 link_unavailable.
- Display currentWorkshop and nextWorkshop separately. Either can be null. Each has prerequisites. The top-level prerequisites list refers to nextWorkshop. A missing next workshop does not mean prerequisites are complete.
- today is fixed to 2026-12-22. schedule projects seven calendar days using workshop dates and assigned pair days. Outside a current workshop it uses the learner stage and SL location. No holiday or cancellation calendar is supplied. Display dates as local calendar labels. No fixed SL seat.
- GET /api/me returns X-TUMO-Session-Remaining-Ms with the remaining lifetime in milliseconds. Only send the optional X-TUMO-Activity header with value 1 on this request after foreground interaction. Polling and focus checks must omit it. An expired session returns 401. The JSON is unchanged.
- Use session.map for the SVG, svgId for the highlighted shape and x/y for the center in a 1000 × 1000 viewBox. Both floor maps are available as SVG and PNG at /maps/map_floor2.svg and /maps/map_floor3.svg with the corresponding .png extension.
- Verify TA-2018 shows 100% attendance, five friends, W18 in room 6 and W33 in room 12. Also test TA-2012 for onboarding, TA-2005 for an Active learner at risk, and TA-2046 for Freeze using supplied accounts.csv locally.
