# Data

We use the [X-Wines](https://github.com/rogerioxavier/X-Wines) dataset. It is released under CC0 (public domain). It contains 100 646 wines and about 21 million real ratings, with grapes, alcohol content, country, region and food pairing.

**Why not Vinmonopolet?** We first planned to use the Vinmonopolet API. The open API only provides product ID, name and date of change. That is too little for filtering and sorting. The import script in `scripts/` is kept for a possible later feature.

**Why not WineSensed as well?** X-Wines has ratings but no written reviews. [WineSensed](https://data.dtu.dk/articles/dataset/WineSensed_Learning_to_Taste_A_Multimodal_Wine_Dataset/23376560) has about 824 000 reviews collected from Vivino, and we looked at adding them ([#87](https://git.ntnu.no/IT2810-H26/T18-Project-2/issues/87)). We chose not to. The licence is non-commercial, and its two pages disagree on whether changes are allowed (CC BY-NC 4.0 or CC BY-NC-ND 4.0). The two datasets share no ID, so there is no direct way to tie a review to a wine in our catalogue. And the VM has 2.7 GB of disk left.

| Version | Wines | Ratings | Used for |
|---|---|---|---|
| Test | 100 | 1 000 | Local development and automated tests |
| Slim | 1 007 | 150 000 | The VM until 17 November 2026 |
| Full | 100 646 | 21 013 536 | The VM, and the load test below |

Local development uses the Test version. The VM uses the Full version, so anyone testing the site
can see that search, filters and pagination stay fast with 100 000 wines and 21 million ratings.
The Full files are not in the repository. The [VM guide](vm.md) explains where to download
them and how to load them.

## Load test with the Full dataset

We loaded the Full version locally and on the VM to show that the solution scales. Search, filtering,
sorting and pagination run in PostgreSQL with indexes (a trigram index for text search and B-tree and
GIN indexes for sorting and filters), and the average and count are stored on the wine, so no query
ever counts 21 million rows. The frontend never loads more than one page of results.

Measured locally on 16 November 2026, on a MacBook Air M4 with PostgreSQL 17, and on the VM on
17 November 2026, on one core of an AMD EPYC 7742 with PostgreSQL 18:

| Step | Rows | Local | VM |
|---|---|---|---|
| Import of wines | 100 646 | 4.8 s | 14.1 s |
| Import of ratings | 21 013 536 | 228.8 s | 443.0 s |
| Recalculating every average | 100 646 wines | 15.3 s | 13.4 s |

| Request | Local | VM |
|---|---|---|
| First page, sorted by rating | 55 ms | 12 ms |
| Search for "pinot noir" | 49 ms | 32 ms |
| Red wine from Italy, rating 4+, sorted by name | 23 ms | 15 ms |
| Counts for every filter group | 57 ms | 344 ms |

On the VM, each request was sent with `curl` through Apache, and the table shows the median of three
runs after one warm-up. The filter counts go through every wine that matches, and the VM has only one
CPU core, so that request is the slowest there.

The database is 2.4 GB in total: 2.2 GB of ratings and 156 MB of wines.
After the import, the VM has 2.7 GB of disk left.

The ratings file is 1 GB, which is larger as one string than Node allows, so the import reads it line
by line and writes it in batches of 5 000. That keeps the memory use flat, whichever version is loaded.

Citation: de Azambuja, R.X.; Morais, A.J.; Filipe, V. X-Wines: A Wine Dataset for Recommender Systems and Machine Learning. *Big Data Cogn. Comput.* 2023, 7, 20. https://doi.org/10.3390/bdcc7010020
