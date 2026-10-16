# Frontend

The page displays the greeting returned by the backend after querying PostgreSQL.

Start PostgreSQL and the backend using the [setup guide](../docs/setup.md).
Then, from `frontend/`, run:

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite. Vite proxies `/api/hello` to the backend at
`http://localhost:3001/`. The page shows a loading message while fetching and an
error message if the request fails.

For production hosting, configure the web server to forward `/api/hello` to the
backend's `/` endpoint as well.
