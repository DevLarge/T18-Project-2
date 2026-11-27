# Contributions

What each member of group T18 did in the project, in short. The pull requests and the reviews on git.ntnu.no show the details.

## How we worked

The group met once a week at school, and discussed the project extensively on Discord between the meetings. Design choices, priorities and who took which issue were decided together there. Almost every pull request was reviewed and merged by another member, so everyone has read and approved code in parts of the project they did not write. The steps are in [Workflow](workflow.md).

## Magnus Andreas Igesund Nerland

Magnus built the first landing page and then most of what belongs to a logged-in user. He wrote user accounts in the backend (register, login, logout), tied reviews to accounts, and built the wine lists with the top 4 favourites in both the API and the interface. He made «Min side» with sorting of the lists and search in the user's own reviews, and the demo user with one-click login and no lockout. He also wrote the README for the third delivery and the part of the VM guide about migrations and backups. He reviewed the sustainability measurements, the VoiceOver test by hand, the search suggestions, the new landing page and the deploy check, and most of the documentation passes.

## Oscar Bakkeng

Oscar set up the Vite project and built the core of the frontend's search. He connected the landing page to the GraphQL API with Apollo Client, and built the search page, the wine detail page, and the filter panel with sorting. Later he fixed scrolling and focus in the filters and added the search suggestions on the landing page. He reviewed most of the backend and database work: the GraphQL API, the migrations, the dataset imports and the load test, the half stars in the API, and user accounts in the backend.

## Sivert Nygård Eikrem

Sivert built the GraphQL backend and the database work: the API against PostgreSQL, the migrations, the dataset import, and the load test with the Full dataset. He built student reviews in the API and the frontend, with half stars, the shared average and the rating distribution, and login in the frontend and similar wines on the wine page. He measured sustainability and fixed the layout shift, tested the site by hand with VoiceOver, closed port 3001 on the VM, and did several documentation passes, including translating the code comments to English. He reviewed the deploy scripts and the check script, the end-to-end tests against the real backend, the theme choice and the mobile menu, the wine lists in the API and the interface, and the search page.

## William Mikal Ruud Schmidt

William wrote the specification and the initial project setup, and did most of the work on deploy and checks: the deploy script for the VM, the `npm run check` script, cache headers, and loading the Full dataset on the VM. He built the automated VoiceOver test, the end-to-end tests against the real backend, and the tests for click targets and focus. In the frontend he built the light and dark theme choice, the new landing page and header, the compact mobile menu, and search that matches words in any order. He wrote the AI section and split the README into the final documentation. He reviewed the student reviews in the API and the frontend, the half stars on the wine page, login in the frontend, the profile page, and the demo login in the backend.
