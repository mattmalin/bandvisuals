# Encore

A browser-local concert archive. Run `npm start` and open http://127.0.0.1:4173. No dependency installation or build is required. Run `npm test` for import, aggregation and export checks.

Import XLSX, XLS, CSV or TSV using the column mapper. One row represents one artist performance, unless a positive integer count column is supplied. Repeated rows intentionally count as repeated sightings. Use separate month and year columns for ambiguous dates. All worksheets can be selected, with a configurable header row.

Both clouds and festival posters share year-seen, genre/tag, city, venue and repeat-appearance filters. The popularity view uses current Last.fm listeners with logarithmic cloud sizing. Unavailable artists are excluded from popularity visuals, but retained in the archive. Genre filters use Last.fm community tags, which can also include eras and moods.

Open **Artist data**, enter a Last.fm API key, and fetch missing records. The key is kept in memory until the dialog closes and is sent only to Last.fm. Artist names are sent directly to Last.fm; files and concert details stay in the browser. Fetches are paced, cancellable, cached per artist and export their source, timestamp and match status. Review source links to confirm or exclude ambiguous artist matches. Live fetching requires a valid key and Last.fm availability/CORS support.

Venue review suggests only punctuation/spacing variants within the same city. Manual merging supports renamed venues; names are not authoritatively geocoded. Original venue values are retained alongside canonical names in the enriched Excel export.

Enriched Excel export preserves original imported column values and appends Encore fields. It exports all valid archive rows, independent of visual filters. Workbook formatting, formulas and skipped invalid rows are not preserved. Export notes explain metadata. SVG artwork and cleaned CSV exports are also available. Browser localStorage is device/origin specific, not cloud backup.

Sample concert history and audience/genre metadata are illustrative and clearly labelled; no Last.fm calls are made for the demo.

Spreadsheet parsing: vendored SheetJS CE 0.20.3 from the official cdn.sheetjs.com distribution (Apache 2.0). Fonts: Google Fonts (DM Sans, Space Grotesk, Barlow Condensed), with local fallbacks. Browser network access is only needed for optional fonts and artist enrichment; parsing is local.
