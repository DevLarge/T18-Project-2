# Requirements: IT2810 Project 2

Short version of the course text. A full-stack, searchable catalogue that should in theory scale to any data size.

## Functionality

- [ ] Search on single terms, case-insensitive, without needless requests (debounce or a button)
- [ ] Result list built for large result sets: pages, or loading more on scroll
- [ ] Detail view for each item
- [ ] Sorting and filtering on the **whole** result set, not only what the client has loaded
- [ ] User-generated data (reviews, ratings, lists, search history, …) stored on the database server and shown in the app
- [ ] Accessibility (universell utforming)
- [ ] Sustainable web development, through design choices
- [ ] Good design and choices that fit the data
- [ ] Database and backend hosted on the group's VM at submission

## Technology

- [ ] React + TypeScript, set up with Vite
- [ ] State management (Redux, MobX, Apollo local state, …)
- [ ] Our own GraphQL backend in Node + TypeScript
- [ ] Any database, installed by us directly on the VM. No Docker.
- [ ] Reuse good third-party components and libraries

## Quality, testing and docs

- [ ] Linting and Prettier
- [ ] Component tests with Vitest
- [ ] Automated end-to-end tests (a longer sequence of interactions) and API tests
- [ ] README that discusses and explains all major choices, including components and API
- [ ] Readable, well-structured code, commented for outside readers
- [ ] Reproducible: easy for others (staff) to install and run
- [ ] AI use documented, with our own control shown through issues, PRs, code review and systematic collaboration
- [ ] Individual contributions summarised in a separate file in Canvas/Blackboard, **not** in git

## VM setup

- [ ] Served by Apache at `http://it2810-18.idi.ntnu.no/project2`
- [ ] Backend preferably on port 3001
- [ ] Everything needed to start the backend is available to staff (in git, or a file readable with sudo on the VM)

## Deliveries

All go to git.ntnu.no plus the prototype on the VM, followed by peer review in FeedbackFruits.

| # | Due | Peer review by | Expected | Extra |
|---|---|---|---|---|
| 1 | 2 Oct | 9 Oct | Specification or draft with mock data | |
| 2 | 16 Oct | 21 Oct | Database and backend running on the VM, some client interaction | |
| 3 | 30 Oct | 6 Nov | First complete prototype (beta): search, paging, sort, filter, sustainability, accessibility | Timesheet |
| 4 | 13 Nov | 20 Nov | Finished project; testing is assessed too | Timesheet for all of Project 2 |
| Final | 27 Nov | | Projects 1 and 2, can still change after peer review | Individual timesheet and description |

## Grading

- Each approved delivery with peer review participation: 10 % of the portfolio.
- Qualitative assessment of the projects: 50 % of the grade, mostly Project 2 (45 %).
- Meeting the requirements alone is not enough for a top grade. It also needs:
  - **Application understanding:** good insight into this kind of app, explores better solutions instead of easy ones, focus on usability and user experience.
  - **Technical understanding:** scales with any amount of data, thoroughly tested for typical and atypical use, efficient and sustainable solutions, competence at every level, reproducible setup and clear docs.
  - **Design:** excellent visual and interaction design, thorough focus on accessibility.

Budget: about 8 hours a week per group member.
