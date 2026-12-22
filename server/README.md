# The Outdoor Escape server

A Cloudflare Worker that lets people sign in with Google, keeps their
events in their account and publishes their games to the games site. The
studio and the sites stay static pages; they call this server only for what
needs a user. See `docs/accounts-and-live-games.md` for the whole plan. This
is its first two steps.

- `src/app.js`: the requests (sign in, sign out, list/get/save/delete events)
- `src/publish.js`: publishing games (`/games/…`), with the GitHub code the
  studio uses (`app/src/publish/github.js`), and requests for approval
- `src/admin.js`: what admins see and do (`/admin/…`): people and requests
- `src/organisers.js`: co-organisers, invites and news (`/events/:id/organisers`,
  `/invites`, `/news`); `src/access.js`: who may work on an event
- `src/google.js`: checking Google's sign-in tokens
- `migrations/`: the database tables (D1)
- `test/`: tests, run in Node with stand-ins for D1 and R2 (`npm test`)

Each event is kept as a file in R2 (`events/<id>/<version>.json`, the same
bundle as "export event", pictures included). The last five versions stay as
a history. The D1 database holds who owns each event and which version is
current. A save made on an old version is refused, so two computers never
silently overwrite each other.

Without the two settings below, the studio has no accounts and works as before.

## Setting it up (once, about 20 minutes)

### 1. A Google sign-in client id

1. Open <https://console.cloud.google.com/>, and create a project (for example
   "Outdoor Escape").
2. Go to **APIs & Services → OAuth consent screen**. Choose **External**, and
   fill in the app name, a support email and a developer email. No scopes are
   needed. Publish the app (or add yourself as a test user while trying it).
3. Go to **APIs & Services → Credentials → Create credentials → OAuth client
   ID**. Choose **Web application**. Under **Authorized JavaScript origins**,
   add:
   - `https://outdoorescape.github.io`
   - `http://localhost:4799`
   - `http://localhost`

   No redirect addresses are needed.
4. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`). It is
   public, not a secret.

### 2. Cloudflare

1. Make a free account at <https://dash.cloudflare.com/>. Open **R2** once and
   turn it on. Cloudflare may ask for a payment method even for the free
   allowance.
2. In this folder:

   ```sh
   npx wrangler login
   npx wrangler d1 create outdoorescape
   ```

   Copy the `database_id` it prints into `wrangler.toml`.
3. Put the Google client id into `wrangler.toml` (`GOOGLE_CLIENT_ID`).
4. Create the storage and the tables, and put the server live:

   ```sh
   npx wrangler r2 bucket create outdoorescape-files
   npx wrangler d1 migrations apply outdoorescape --remote
   npx wrangler deploy
   ```

   The last command prints the server's address, like
   `https://outdoorescape.<your-name>.workers.dev`.

### 3. The studio

On GitHub, open the main site's repository, then **Settings → Secrets and
variables → Actions → Variables**. Add two repository variables:

- `SERVER_URL`: the address from `wrangler deploy`
- `GOOGLE_CLIENT_ID`: the client id

Run the deploy workflow again, or push anything. The events page then shows
**Sign in with Google**.

### 4. Publishing through the server (optional)

With this, signed-in people publish without a GitHub token of their own.
Without it, the studio publishes with a token, as before.

1. Make a fine-grained GitHub token, as on the studio's Publishing page:
   resource owner **outdoorescape-games**, only the repository
   **outdoorescape-games.github.io**, permission **Contents: Read and write**,
   nothing else. Note when it expires, and replace it before then.
2. Give it to the server (it is kept encrypted by Cloudflare, never in a file):

   ```sh
   npx wrangler secret put GITHUB_TOKEN
   ```
3. Apply the new tables (`0002_games.sql`, `0003_publish_requests.sql`), and
   put the server live again:

   ```sh
   npx wrangler d1 migrations apply outdoorescape --remote
   npx wrangler deploy
   ```
4. Make yourself an admin (sign in to the studio once first). An admin may
   publish, and may take over games published before the server, which
   belong to nobody yet:

   ```sh
   npx wrangler d1 execute outdoorescape --remote --command "UPDATE users SET role = 'admin' WHERE email = 'you@example.com'"
   ```

Who may publish: admins, and members an admin allows ("publishes directly").
Every other signed-in member sends each game for approval: it waits on the
server until an admin approves it (the server then publishes it, as theirs)
or turns it down with a note. Admins do all this in the studio, on the admin
page (**My account → Admin page**, or `#/admin`): the games waiting, with a
preview of each one's public page; the last decisions; and everyone with an
account, where they can allow publishing, make admins and block people.

To let every signed-in member publish without approval, set
`PUBLISH_OPEN = "1"` under `[vars]` in `wrangler.toml` and deploy. Each
game's address belongs to whoever first published there; nobody else can
publish to it or take it down. The studio sees a change to someone's
permissions the next time it loads their account's events.

### Co-organisers

The owner of an event invites people by email, on the event's web tab
(**Co-organisers**). Whoever signs in with that Google address sees the
invite on **My account** and can join. Co-organisers open, change and
publish the event (at its game's address, with approval if their account
needs it); only the owner invites, removes people or deletes it. Nothing is
emailed: invites and other news show in the studio, with a count on the
account button.

### Live and long-lived games

Apply the runs tables (`0005_runs.sql`) and put the server live again:

```sh
npx wrangler d1 migrations apply outdoorescape --remote
npx wrangler deploy
```

An event saved to the account can then be run from its web tab (**Live
game**): a live run, where teams join with a name and the organisers watch
them, send messages and open stations; or a long-lived run that anyone with
the game's QR code can play until its end date, with a fastest table and
problem reports. Phones ask the server for news every few seconds (8 s in a
live game, a minute in a long-lived one); the server's clock does the timing.
A station's release code reaches the phones only after the organisers open
that station. Starting a new run of a game ends the one before.

## Trying it on this computer

```sh
cd server
npx wrangler d1 migrations apply outdoorescape --local
npx wrangler dev            # the server at http://localhost:8787
```

and in `app/.env.local` (not committed):

```
VITE_SERVER_URL=http://localhost:8787
VITE_GOOGLE_CLIENT_ID=<the client id>
```

then restart the studio's dev server.

## Later

- Making someone an admin:
  `npx wrangler d1 execute outdoorescape --remote --command "UPDATE users SET role = 'admin' WHERE email = '…'"`
- A new migration goes in `migrations/` as the next numbered file, applied with
  `npx wrangler d1 migrations apply outdoorescape --remote`.
