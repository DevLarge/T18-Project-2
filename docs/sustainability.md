# Sustainability

We follow the principle from the course: measure, set a budget and show the numbers.

## Design choices

- No video or large images on the landing page. They would slow the page down and use power and bandwidth on every visit, without helping anyone find a wine. A video makes sense where the first impression is the point, such as the website for a portfolio, a restaurant or a stunt driver. Here the wines are the point, so the landing page opens with the search field. The app has no image or video files at all; the bottles and the drawings on the landing page are SVG in the code.
- SVG bottle illustrations instead of product photos. One small reusable component replaces thousands of images.
- System fonts. The site downloads no web fonts.
- Dark mode, which uses less energy on OLED screens. The site follows the system setting (`prefers-color-scheme`), and the user can also choose light or dark in the header.
- A "Last inn flere" button instead of infinite scrolling. Data is only loaded when the user asks for it.

## Technical choices

- Code splitting per page with `React.lazy`. The landing page does not load the code for search and the detail page.
- The landing page loads all its content in one GraphQL query, with only the fields it shows. The only other request is `Me` (who is logged in), which every page shares and Apollo caches. An end-to-end test checks both.
- Search, filtering, sorting and pagination run in the database. A page returns at most 50 wines.
- The rating average is stored on the wine, so no query counts millions of rows.
- DataLoader batches the lookups a page needs, so a page of wines runs one query per field instead of one per wine.
- The Apollo cache, so we do not fetch the same data twice. Going back to a wine the user has already seen sends no requests at all.
- Debounce on the search field (300 ms). An end-to-end test checks that a whole word sends only one search.
- Apache compresses HTML, CSS and JavaScript with gzip. The main JavaScript file goes from 377 kB to 119 kB.
- Apache sends cache headers for the built files. The JavaScript and CSS files have a hash of their content in the name, so the browser keeps them for a year and does not ask for them again (`Cache-Control: public, max-age=31536000, immutable`). `index.html` gets `no-cache`: the browser asks on every visit if it has changed, and gets a short «not changed» answer when it has not. Before, Apache sent only an `ETag`, so the browser had to guess how long to keep each file or ask again for every one. The [VM guide](vm.md#cache-headers) has the configuration.
- The main area of every page is at least one screen tall, so the footer does not jump while a page's code loads (see the layout shift below).

**Planned:**
- Compress the API's JSON responses in Apache. Today they are sent uncompressed.

## Budget and measurements

Measured on 27 November 2026 on the VM, after the last deploy, with the Full dataset (100 646 wines).
The bytes are what actually went over the network (`transferSize` from the browser's Resource Timing
API), so compressed files count at their compressed size. A first visit is a new browser
profile with an empty cache. A repeat visit is a reload afterwards.

| Metric | Budget | Measured | Date | How we measure |
|---|---|---|---|---|
| JavaScript on the landing page (gzip) | Less than 150 kB | 183.9 kB (over budget) | 27 Nov 2026 | Transferred JavaScript on the VM, from Resource Timing |
| Data transferred, landing page | Less than 300 kB | 202.3 kB in 21 requests on the first visit, 7.8 kB on a repeat visit | 27 Nov 2026 | Resource Timing on the VM |
| Data transferred, wine page | Less than 300 kB | 188.2 kB on the first visit, 5.1 kB on a repeat visit, 0 kB back to the same wine within the app | 27 Nov 2026 | Same method |
| Data transferred in a fixed search scenario | Less than 500 kB | 258.5 kB: 209.0 kB of code and styles, and 49.5 kB from the API in 8 requests | 27 Nov 2026 | Same method, through the whole scenario |
| Lighthouse (mobile) | Performance at least 90, accessibility 100 | On the VM: performance 95, accessibility 100, best practices 78, SEO 100 on the landing page, and 95 / 100 / 78 / 100 on the search page. Performance is the median of three runs, which gave 94 to 96 on the landing page and 91 to 96 on the search page | 27 Nov 2026 | Lighthouse 13.6 from the command line, in Chrome with a new profile and no extensions, against the VM |
| Cumulative Layout Shift (CLS) | Less than 0.1 | 0.356 on the VM before the fix. 0.021 on the landing page and 0.005 on the search page after it, measured locally. On the VM on 27 November: 0.020 or less on the landing page and 0 on the search page | 23 and 27 Nov 2026 | Lighthouse, as above |
| CO2 per visit | Less than 0.1 g | Landing page 0.030 g (0.001 g repeat visit), wine page 0.028 g (0.001 g repeat visit), the whole search scenario 0.038 g | 27 Nov 2026 | CO2.js 0.16, Sustainable Web Design model v4 (`perVisit`), with the transferred bytes |

The search scenario is: open the landing page, search for "riesling", filter on white wine, and load one
more page of results. We first planned red wine, but there are only 7 red rieslings, too few for a second
page, so we changed it to white wine.

**What the numbers show.** A first visit is mostly code: 183.9 of the 202.3 kB on the landing page is
JavaScript. After that, the browser keeps the code and Apollo keeps the data, so a repeat visit costs
7.8 kB, and moving around inside the app costs only the data for what is new. The whole search scenario,
with two pages of results, stays well under its budget.

**JavaScript over budget.** The landing page has been over the 150 kB budget since we added Apollo
Client, and the search suggestions on 26 November added 17.7 kB more, mostly Downshift. The last
changes on 27 November, among them the theme choice and the new landing page, added 2.6 kB. We chose
Downshift because a combobox that works with a keyboard and a screen reader is easy to get subtly wrong.
We keep the budget rather than raising it. The next step would be to load the suggestions only when the
user starts typing.

**The search scenario came out 77 kB lighter than on 23 November.** Most of that is likely the change in
how we measured the first visit, not a real saving, so we do not count it as an improvement.

**Layout shift.** Lighthouse showed that the low performance score came mainly from Cumulative Layout
Shift: 0.356, where under 0.1 is good. While a page's code loaded, only «Laster …» was in the main area,
so the footer sat high up and was pushed down when the page came. We gave the main area a minimum height
of one screen, and CLS went down to 0.021 on the landing page and 0.005 on the search page, measured on a
local build (`npm run build` and `npm run preview`). With the fix on the VM, performance went from 78 to
93 on the landing page and from 79 to 95 on the search page.

**Best practices 78.** The VM serves the site over HTTP, not HTTPS, which Lighthouse marks down. The same
build gets 96 locally, where Chrome treats `localhost` as secure. Run Lighthouse in an incognito window:
with extensions in the browser, the same page got 56.

**Earlier numbers.** On 30 October, Lighthouse performance was 39, mainly because Apache did not
compress files at the time and the test was run over VPN. Turning on compression took it to 78.
