# Manual testing: users and user data

The automated tests cover the logic, the API and the interface with a stubbed API. This guide covers
what only a real browser, a real cookie and a real database can show. Run it before a pull request
that changes login or anything a user saves, and write in the pull request which parts you ran.

The commands are for Git Bash. In PowerShell, leave out `winpty`.

## Before you start

```bash
cd backend && npm run db:migrate && npm run dev     # terminal 1
cd frontend && npm run dev                          # terminal 2, http://localhost:5173/project2/
```

- Use usernames that start with `test_`, so test data is easy to find and remove (see the end).
- Use two browser windows: a normal one and a private one. They have separate cookies, so they act
  as two different people.
- Keep DevTools open (F12): **Network** shows each GraphQL request, and **Application → Cookies**
  (Chrome) or **Storage → Cookies** (Firefox) shows the session cookie.
- To look in the database: `winpty psql -h localhost -U vinmonopolet_app -d vinmonopolet`.

## 1. Register and log in (`/konto`)

| Step | Expected |
|---|---|
| Press «Logg inn» with empty fields | A Norwegian message under each field, red borders, and focus in the username field. No request in Network |
| Type in a field with a message | The message under that field goes away |
| Choose «Lag bruker» and type `Test Kari` | «Brukernavnet kan bare ha bokstavene a–z, tall og understrek» under the username |
| Type `Test_Kari` and the password `kort` | The password message, and focus moves to the password field |
| Type `Test_Kari` and a password of 8+ characters | The user is created as `test_kari`, and the menu shows `test_kari` |
| `SELECT id, username, left(password_hash, 20) FROM app_user ORDER BY id DESC LIMIT 1;` | A generated `id`, the username in lowercase, and a hash starting with `scrypt$`. The password is not stored |
| Network: the `Register` response | `id`, `username` and `createdAt`, nothing more. The response headers set `kk_session` with `HttpOnly` |
| Console: `document.cookie` | Does not show `kk_session` |
| Log out, then register `test_kari` again | «Brukernavnet er opptatt» under the username field |
| Log in with a wrong password | «Feil brukernavn eller passord.» at the bottom of the form, not next to a field |

## 2. Staying logged in

| Step | Expected |
|---|---|
| Reload the page | Still logged in |
| Restart the backend (Ctrl+C, `npm run dev`) and reload | Still logged in, because the session is in the database |
| `DELETE FROM user_session;` in psql, then save a review without reloading | The error message, and the header shows «Logg inn» at once: the page fetched `me` again |
| Log out on `/konto` | The menu shows «Logg inn». The row in `user_session` is gone |

## 3. Reviews

| Step | Expected |
|---|---|
| Logged out: open a wine | The reviews and the average show. Instead of the form: «Logg inn for å gi din dom» |
| Click the link and log in | You come back to the same wine, and the form shows |
| Give 3.5 stars and a comment | «Dommen er lagret.» The review shows with your username, and the average changes |
| Reload | The form says «Din dom» and shows your stars and comment |
| Change to 4 stars and save | The same review changes. There is no second one |
| Open the landing page | «Nylig dømt» shows the review with your username |
| Private window: log in as `test_ola` on the same wine | Your review is visible, but the form is empty: `test_ola` has not reviewed it |
| As `test_ola`: give a review | Two reviews, each with its own username |
| Normal window: «Slett dommen» | «Dommen er slettet.» Only your review goes. The average goes back |
| Stop the backend and save a review | «Vi fikk ikke lagret dommen.» with the reason. Start the backend again and it works |

Old reviews from before login show as «Anonym student». To make one:

```sql
WITH s AS (INSERT INTO student (user_id) VALUES (gen_random_uuid()) RETURNING id)
INSERT INTO review (wine_id, student_id, rating, comment) SELECT <wine id>, id, 2, 'Fra før innlogging' FROM s;
```

## 4. The API directly

curl keeps the cookie in a file, like a browser. Apollo needs the JSON content type (CSRF protection).

```bash
API=http://localhost:3001/graphql
H='content-type: application/json'

curl -s -c /tmp/kk.jar -b /tmp/kk.jar $API -H "$H" \
  -d '{"query":"mutation { register(input: {username: \"test_curl\", password: \"langt-nok-passord\"}) { id username } }"}'
curl -s -b /tmp/kk.jar $API -H "$H" -d '{"query":"{ me { username reviews { totalCount } } }"}'   # the user
curl -s $API -H "$H" -d '{"query":"{ me { id } }"}'                                               # null without the cookie
curl -s $API -H "$H" -d '{"query":"{ me { passwordHash } }"}'                                     # error: no such field
curl -s $API -H "$H" -d '{"query":"mutation { deleteReview(wineId: \"1\") }"}'                    # UNAUTHENTICATED
```

Things that should fail:

| Step | Expected |
|---|---|
| Fail to log in 10 times for the same username | `TOO_MANY_ATTEMPTS`, also with the right password. Works again after 15 minutes or a backend restart |
| Change one character of `kk_session` in DevTools and reload | Treated as logged out |
| `UPDATE user_session SET expires_at = now() - interval '1 minute';` and reload | Treated as logged out |
| `DELETE FROM app_user WHERE username = 'test_ola';` | The user's sessions and reviews go too (`ON DELETE CASCADE`) |

## 5. Wine lists in the interface

| Step | Expected |
|---|---|
| Logged out: press the heart on a wine card | You are sent to `/konto`. After logging in, you come back to the same page |
| Logged in: press the heart and the bookmark on a card | Both fill in at once. The same wine elsewhere on the page, and on the wine page, shows the same |
| On the wine page: «Vil prøve», then «Har prøvd» | «Vil prøve» turns off at once |
| On the wine page: «Har prøvd», then «Vil prøve» | Both stay on. The wine is on `/mine/vil-prove` and on `/mine/har-provd` |
| On the wine page, logged in and out: press «Slik virker listene» | The note «"Har prøvd" tar vinen av "Vil prøve" …» opens under it, and closes on the next press. A screen reader says if the button is expanded or collapsed |
| `/mine/vil-prove` | The wines with a bookmark, newest first. Logged out, the page sends you to `/konto` |
| On `/mine/vil-prove`: press the bookmark on a wine | The card goes at once, «Fjernet fra listen …» is read, and focus moves to the heading «Vil prøve» |
| The same user in a private window | The same lists: they are stored on the user, not in the browser |
| Stop the backend and press a heart | The heart goes back, with «Vi fikk ikke lagret endringen.» and the reason |
| Only the keyboard: Tab to the buttons, Space or Enter | Everything can be reached and changed, and focus is always visible |

## 6. Moving an old «Vil prøve» list

Before login, «Vil prøve» was stored in the browser. It moves to the first user who logs in there.

1. Logged out, in the DevTools console: `localStorage.setItem('kk:wishlist', JSON.stringify(['ID1', 'ID2']))`
   with two wine ids from your database, and one that does not exist (`'999999999'`).
2. Log in and open `/mine/vil-prove`. The two wines are there, `ID2` at the top.
3. `localStorage.getItem('kk:wishlist')` in the console gives `null`: the old list is gone and is not moved again.

## 7. Wine lists and the top 4 through the API

Log in with curl as in section 4, then define a short helper and pick a wine:

```bash
q() { curl -s -b /tmp/kk.jar $API -H "$H" -d "{\"query\":\"$1\"}"; echo; }
VIN=$(curl -s $API -H "$H" -d '{"query":"{ wines(first: 1) { edges { node { id } } } }"}' | grep -o '"id":"[0-9]*"' | head -1 | cut -d'"' -f4)
echo "VIN=$VIN"
```

| Step | Expected |
|---|---|
| `q "mutation { setWineInList(wineId: \\\"$VIN\\\", list: WANT_TO_TRY, inList: true) { myLists } }"` | `["WANT_TO_TRY"]`. Running it again gives the same, and no second row in `user_wine` |
| The same with `list: FAVOURITE` | `["FAVOURITE","WANT_TO_TRY"]`, always in that order |
| The same with `list: TRIED` | `["FAVOURITE","TRIED"]`: «Har prøvd» took it off «Vil prøve» |
| `q "{ me { wines(list: FAVOURITE) { totalCount edges { node { name } } } } }"` | The wine, newest first |
| Put the wine on «Vil prøve» again, then `saveReview` on it | `myLists` has `TRIED` and not `WANT_TO_TRY`. After `deleteReview`, `TRIED` is still there |
| Add three favourites, then `setTopFavourites(wineIds: [...])` with them in a chosen order | `topFavourites` in that order |
| `setTopFavourites` with five wines, the same wine twice, or a wine that is not a favourite | `BAD_USER_INPUT`, and `topFavourites` is unchanged |
| Take a wine in the top 4 off the favourites | It leaves `topFavourites`. The others keep their order |
| The mutations without the cookie (leave out `-b /tmp/kk.jar`) | `UNAUTHENTICATED` |
| `SELECT list, wine_id, top_position FROM user_wine WHERE user_id = (SELECT id FROM app_user WHERE username = 'test_curl');` | The same as the API shows |

## 8. The demo user

`API` and `H` are set as in section 4.

| Step | Expected |
|---|---|
| `npm run db:seed:demo` in `backend/`, twice | «Demo user ready» both times, with no error |
| Log in as `demo` / `kork-og-krone` at `/konto` | Logged in |
| Log out, then press «Logg inn som demobruker» at `/konto` | Logged in as `demo` and sent to «Min side», which says the account is shared. `/konto` says it too |
| Log in as another user | No demo notice on «Min side» or `/konto` |
| Press the button with the backend on a database without the demo user | «Demobrukeren er ikke satt opp på denne serveren ennå.» |
| `curl -s -i -c /tmp/demo.jar $API -H "$H" -d '{"query":"mutation { loginAsDemo { username } }"}'` | `"username":"demo"`, and `Set-Cookie: kk_session=…; HttpOnly` that expires in about 24 hours |
| `curl -s -b /tmp/demo.jar $API -H "$H" -d '{"query":"{ me { username } }"}'` | `"username":"demo"` |
| The `login` mutation for `demo` with a wrong password 12 times, then the right password | `INVALID_CREDENTIALS` every time, never `TOO_MANY_ATTEMPTS`, and then logged in. Do it in one run of the backend: the counter is in memory |
| The same for a normal user such as `test_lock` | `TOO_MANY_ATTEMPTS` on the 11th wrong password |
| `SELECT u.username, s.expires_at - s.created_at FROM user_session s JOIN app_user u ON u.id = s.user_id WHERE u.username IN ('demo', 'test_lock') ORDER BY s.created_at DESC LIMIT 5;` | About `1 day` for new demo sessions, `30 days` for `test_lock`. Demo sessions from before this change keep their 30 days |
| `loginAsDemo` with the backend on the test database without the demo user (`DATABASE_URL=…/vinmonopolet_test npm run dev`) | `DEMO_USER_MISSING`, and no `kk_session` in the cookie file |
| `q "{ me { topFavourites { name } wines(list: FAVOURITE) { totalCount } reviews { totalCount } } }"` as `demo` | Four wines in the top 4, six favourites and five reviews |

## 9. «Min side»

Log in as `demo` (see section 8), which has favourites, a top 4, both other lists and reviews.

| Step | Expected |
|---|---|
| «Min side» in the menu | The username and «Medlem siden …», the top 4 in its frame with four numbered places, the four newest wines on each list with «Se alle …», and «Mine dommer» |
| Logged out: open `/mine`, `/mine/favoritter` or `/mine/dommer` | You are sent to `/konto`, and come back to the same page after logging in |
| A new user with nothing saved | Every part explains how to fill it, with a link to the search. The top 4 shows four «Ledig plass» |
| «Se alle … favoritter» | The whole list, «Tilbake til Min side» at the top. With more than 24, «Last inn flere», and focus on the first new wine |
| A wine in a list on «Min side», then its back link | «Tilbake til Min side», or «Tilbake til listen» from a list page |
| Take the heart off a wine in the top 4, in «Favoritter» | It leaves «Favoritter» and the top 4 at once. Focus moves to the heading, and «Fjernet fra listen …» is read |
| «Endre topp 4» | Focus on the heading «Endre topp 4». The top 4 in order, with «Flytt opp», «Flytt ned» and «Ta ut», and the other favourites with «Legg til» |
| Move a wine down, take one out, add another, «Lagre topp 4» | The new order in the frame, «Topp 4 er lagret.» is read, and focus is on «Endre topp 4». The same after a reload and in a private window |
| Four wines chosen: «Legg til» on a fifth | Nothing happens, and the button is described by «Topp 4 er full …» |
| Change something, then «Avbryt» | The top 4 as before |
| `/mine/vil-prove`: «Sorter etter» → «Navn A–Å», then reload | A to Z, `?sortering=navn` in the URL, and the same order after the reload |
| On a list page: change the order a few times, then the browser's back button | Back to «Min side», not to the previous order |
| On a list page: Tab to «Sorter etter», then the arrow keys (on a Mac they open the menu: choose with the arrow keys and Enter) | The order changes, focus stays on the select, and a screen reader reads «… viner, sortert etter …» when the list has loaded |
| After a change of order: «Last inn flere» | Focus moves to the first new wine. The screen reader reads nothing more |
| A list page sorted by «Din dom» | The wines you have reviewed, highest first, then the others |
| A wine on a list page sorted by name, then «Tilbake til listen» | The list, still sorted by name |
| `/mine/dommer`: «Eldste først», then reload | The oldest first, `?sortering=eldste` in the URL, and the same order after the reload |
| `/mine/dommer`: type a word from a comment in «Søk i dommene dine» | After a short pause, only the reviews with that word, `?q=` in the URL, focus still in the field, and «Viser … for «…»» is read |
| `/mine/dommer`: search for a wine name without accents (`chateau` for «Château») | The review of that wine |
| `/mine/dommer`: search for a word no review has | «Ingen dommer for «…»», with the search field and the order still there |
| `/mine/dommer` with a search: «Eldste først», then reload | The search and the order are both kept |
| `/mine/dommer` with a search: open a wine, then «Tilbake til Mine dommer» | The same search and order as before |
| Edit an old review on its wine page, back to `/mine/dommer` | It keeps its place, with «Gitt … · endret …» |
| `/mine/noe-annet` | «Fant ikke listen», with a link to «Min side» |

With only the keyboard (Tab, Shift+Tab, Enter, Space) and with a screen reader (NVDA: H for the
next heading; VoiceOver: VO+Cmd+H):

| Step | Expected |
|---|---|
| Move through «Min side» by headings | «Min side» (h1), then «Topp 4», «Favoritter», «Vil prøve», «Har prøvd» and «Mine dommer» (h2), and each wine or review (h3) |
| The whole of «Endre topp 4» with only the keyboard | Every button can be reached and pressed, focus is always visible and never jumps to the top of the page |
| «Flytt opp» on the wine in place 1 | Read as dimmed or unavailable, and it can still have focus |
| Each change in «Endre topp 4» | Read out, for example «Origem Merlot er flyttet til plass 2.» |
| axe DevTools on «Min side», with and without «Endre topp 4» open, and on `/mine/dommer` | No violations |

## 10. Accessibility

| Step | Expected |
|---|---|
| Steps 1 and 3 with only the keyboard (Tab, Shift+Tab, arrows on the stars, Enter, Space) | Everything can be reached, and focus is always visible |
| Press «Logg inn» and watch the button | «Logger inn …», and focus stays on the button |
| Empty form with a screen reader (NVDA on Windows, VoiceOver: Cmd+F5) | Focus moves to the first field, and the message is read with it |
| 400 % zoom, or 320 px width in DevTools | No horizontal scrolling |
| A password manager | Offers to save on registration and fills in on login (`autocomplete`) |

## Checklist for new user data (favourites, lists, follows)

Use the same method for every feature that stores data for a user:

- **Saved:** the data is in the table with the right `user_id`, and still there after a reload, a backend restart, and in another browser where the same user is logged in.
- **Only yours to change:** another user (the private window) cannot change or delete it, also not by sending the mutation by hand.
- **Login required:** the mutation without a cookie gives `UNAUTHENTICATED`, and the interface sends visitors to `/konto` and back.
- **Shown at once:** the page updates without a reload after saving, and shows nothing from the previous user after logging out and in as someone else.
- **Edge cases:** a double click on save, the same wine twice, a wine that does not exist, and an empty list.
- **Deleted with the user:** `DELETE FROM app_user WHERE id = ...` also removes the data.

## Removing test data

```sql
DELETE FROM app_user WHERE username LIKE 'test\_%';              -- sessions, reviews and lists go with it
DELETE FROM review WHERE comment = 'Fra før innlogging';
```

Deleting reviews in SQL does not recalculate the averages on the wine. Save or delete a review on the
wine through the site afterwards if the local averages must be exact.
