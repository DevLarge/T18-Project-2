# Further work and known issues

## Further work

What we would do next, in the order we would do it:

- Load the search suggestions only when the user starts typing, to bring the landing page back under the 150 kB JavaScript budget.
- Compress the API's JSON responses in Apache. Today they are sent uncompressed.
- Keyset pagination instead of an offset, so pages deep into a large result stay fast.
- Run the backend with `NODE_ENV=production` on the VM, so API errors do not include a stack trace.
- Make the deploy script check that the service itself answers, not only that something answers on port 3001.
- eslint-plugin-jsx-a11y.
- A separate «Om» page, so the landing page can have less text.
- Other users' public profiles, and searching for other users. The tasks are written in [#132](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/132), [#133](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/133) and [#134](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/134).

## Ideas we chose not to build

These issues are closed as «not planned». Each one has the reason as its last comment.

| Issue | Idea | Why not |
|---|---|---|
| [#132](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/132), [#133](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/133), [#134](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/134) | Look up another user in the API, a public profile page, and a search for users | Not enough time before the deadline. The lists are already public in the data model, so this is the next feature we would build |
| [#97](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/97) | Search for and follow other users | The first part was split into #132–#134. Following users, and a feed of their reviews, was dropped to save time |
| [#99](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/99) | A price in each review, and sorting by average price | X-Wines has no prices. Too few reviews would have a price for the sort order to mean anything |
| [#87](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/87) | The WineSensed dataset, for written reviews | Unclear non-commercial licence, no ID shared with X-Wines, and little disk left on the VM. See [Data](data.md) |
| [#83](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/83) | Collections of wines, like playlists | Favourites with a top 4, «Vil prøve» and «Har prøvd» cover the main need with three fixed lists. Free lists would need a new data model and new pages, and there was no time for that |
| [#84](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/84) | A map or a globe, and a search for similar wines | An idea without tasks. X-Wines has no tasting notes to compare wines by |
| [#16](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/16) | Interactive pictures and animations | Partly done in [#94](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/94): the landing page got drawings and bottle tiles, all drawn in SVG. We did not add more animation |

## Known issues

- Country is not part of the search text, because the country filter covers it.
- The cursors in the API hold an offset, which is slower deep into large results. With the Full dataset, the first pages still answer in under 60 ms (see the [load test](data.md#load-test-with-the-full-dataset)).
- The database and its user are still called `vinmonopolet` and `vinmonopolet_app`, from before we switched dataset. Renaming would mean everyone rebuilding their database, so we kept the names.
- Reviews from before login have no account and are shown as «Anonym student». The old `student` table they belong to is still in the database.
- API errors include a stack trace with file paths on the VM, because the backend does not run with `NODE_ENV=production`.
- The deploy script checks that something answers on port 3001, not that it is the new backend. On 27 November, a backend started by hand from a group member's home folder still held the port, and the check passed with old code. If a new feature is missing after a deploy, run `sudo ss -ltnp | grep 3001` on the VM and check that the process is the `project2-backend` service.
