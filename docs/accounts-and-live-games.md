# Accounts, moderation and live games: the plan

Today the studio keeps events in the browser, and only someone holding a
GitHub token can publish. This plan adds a small server so that anyone can
sign in, publish, share for inspiration and run a game live, while keeping
the answers sealed.

## In one minute

- **Server:** Cloudflare Workers, with its D1 database (SQL), R2 file
  storage and Durable Objects for live games. Free at our size; about $5 a
  month once usage grows (check current pricing).
- **Sign-in:** Google, or a link sent by email. No passwords to keep.
- **Every event has an owner.** Only the owner and the co-organisers they
  invite can edit, publish or delete it. The server checks this on every call.
- **Sharing has three settings:** private, players' link (as today), and
  public (in an inspiration gallery others can copy from). A public event is
  shown without its answers.
- **Moderation:** public events wait for approval before they are listed,
  anyone can report one, and the admin can hide or remove anything.
- **Live games:** an organiser starts a *run* of a game. Players join it with
  a QR code. From their phone the organiser opens stations, sends hints, sees
  each team's progress and the clock. The server keeps the time.
- **Built in four steps,** each usable on its own (see the end).

## The parts

```
 Studio (browser) ──┐
 Players' phones ───┼──► Worker (API) ──► D1: users, events, runs, reports
 Organiser's phone ─┘         │       ──► R2: published pages, pictures
                              └──────► Durable Object: one per live run
```

- The **studio, the main site and the games site** stay static pages, as
  today. They talk to the Worker for anything that needs a user.
- The **Worker** checks who is calling and what they may do, then reads or
  writes the database and storage.
- The GitHub token, if we keep publishing to the games repository, lives
  only in the Worker. Users never see a token.

## Users and roles

| Role | Who | Can |
| --- | --- | --- |
| Visitor | anyone | play published games, browse the public gallery, copy a public event |
| Member | signed in | everything above, plus create events, publish them, make them public |
| Organiser | invited to an event by its owner | edit and run that event |
| Owner | made the event | everything on it, including invite, delete, change sharing |
| Admin | us | approve, hide or remove any public event; block a user |

## The data

- **users:** id, name, email, sign-in provider, role (member or admin), blocked
- **events:** id, owner, title, the event itself (as the studio saves it today),
  sharing (private, link or public), listing state (none, waiting, listed or
  hidden), created and updated
- **event_organisers:** event, user, invited by, when
- **reports:** event, who reported (or none), reason, when, handled
- **runs:** id, event, started by, start and end, the window it may be played
  in, state (waiting, on, paused or over)
- **run_teams:** run, team name, joined, the time each station was opened and
  solved, hints used, penalties

## Keeping answers safe

- The answers and codes stay in the event, which only its owner and
  organisers can read.
- What players get is sealed as it is today: each station locked with the
  previous answer, a place or an organiser's release.
- A **public** event is stored with its answers removed. Whoever copies it
  fills in their own.
- In a live run, the keys of the stations that wait for the organiser stay on
  the server until the organiser opens them, so reading the page's code does
  not help.

## Moderation

1. The owner marks an event public: it goes into the queue as *waiting*.
2. The admin sees the queue on an admin page and approves it (*listed*) or
   not.
3. Anyone can press **Report** on a listed event. A few reports hide it
   automatically until the admin looks.
4. The admin can hide any event and block a user. A blocked user can still
   sign in and see their own events, but cannot publish.

Later, when there are many: trusted members whose events list without
waiting.

## Running a game live

1. **Start:** an organiser opens the event and taps *Start a game*. The server
   creates a run (a Durable Object, a small live room) and shows a QR code.
2. **Join:** each team scans it, types a team name and gets the first station.
3. **During the game** the organiser's phone shows each team: its station,
   how long they have been on it, and where they are if they agreed to share
   it. The organiser can:
   - open a station that waits for approval, or let it open by a rule: at a
     set time, a number of minutes after the start, or on arrival at its place
   - send a hint or a message to one team or to all
   - pause or end the game, add a time penalty, give extra time
4. **The clock:** the server's time is the one that counts. It records the
   start, each station's opening and solving, and the finish. A game can have
   a window ("only Saturday 16:00 to 18:00"), a countdown, and teams can start
   one after another.
5. **The end:** a results table with every team's total time and time per
   station, to show on a screen or share.
6. **Weak signal:** what is already open keeps working offline, and the phone
   catches up when the signal returns. A release code the organiser reads out
   remains as a fallback.

## A stable QR code for each game

A published game already has an address that doesn't change when it is
published again (`play.html?g=<name>`). Its QR code can be printed once, well
before the day, on a poster, a flyer or an invitation.

With live runs, the same QR code leads to whichever run of the game is on:

- **A run is on:** scanning joins it, as a new team.
- **No run is on:** the phone shows when the next one starts, or, if the
  organisers allow it, the game plays on its own like today.
- **The stations' QR cards** ("opens station 3", already in the studio) stay
  the same from run to run. In a live run the server can also ask for the
  organiser's go-ahead, not only the code.

## Long-lived games anyone passing by can play

A game can stay up for weeks or months, for whoever comes across it. Its
creator sets it up once, and then it runs by itself, with no organiser:

- **The start:** a QR poster where people pass (a park entrance, a library, a
  trail head), or the game's link shared online. Anyone who scans it starts
  playing on their own phone, alone or with friends, whenever they like.
- **The stations:** each opens on arrival at its place, or with the QR card
  posted there, so nothing has to be handed out. Puzzles live on the phone,
  or on weatherproof posters at the places.
- **Many players at once, at any time:** each phone keeps its own progress.
  The server counts how many started and how many finished, and how long it
  took them, and can show a "fastest today" table.
- **Looking after it:** the creator sees when a station stops being solved
  (a poster was torn down, a place changed), can change a station or pause the
  game, and can set an end date. The player's phone has a "report a problem"
  button for a missing poster or a place that can't be reached.
- **Safe and tidy:** such games are public, so they go through the same
  approval as public events, and posting in public places needs permission.

## The steps

1. **Sign-in and events on the server.** The studio saves events to the
   server and syncs them with the browser. Only the owner can open them.
   Importing what is in the browser today is one click.
2. **Publishing through the server.** No more tokens. Co-organisers by invite.
3. **Public events and moderation.** Sharing settings, the inspiration
   gallery with *Use as a starting point*, reports and the admin page.
4. **Live runs.** Starting a run, teams joining by the game's stable QR code,
   the organiser's controls, timing and results.
5. **Long-lived games.** Games that run by themselves for anyone passing by,
   with play counts, a "fastest" table, problem reports and an end date.

Done so far: steps 1, 2, 4 and 5 (see `server/README.md` for setting them
up), and the organisers' release codes, which work without a server. Live
runs and long-lived games start from the event's web tab; the organisers
watch a run on its own page. Publishing goes
through an admin's approval unless an admin allows a member to publish
directly, and admins manage people on the studio's admin page. News (invites,
decisions, games waiting) shows in the studio only, for now; email can come
later.

## What we need to set up

- A Cloudflare account, a Worker, a D1 database and an R2 bucket.
- A Google sign-in key, and an email sender for the link sign-in.
- Optionally a domain of our own, for nicer addresses than `*.workers.dev`.
