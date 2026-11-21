# Encore

A browser-local concert archive. Run `npm start` and open http://127.0.0.1:4173. No dependency installation or build is required. Run `npm test` for import, aggregation and export checks.

Import XLSX, XLS, CSV or TSV using the column mapper. One row represents one artist performance, unless a positive integer count column is supplied. Repeated rows intentionally count as repeated sightings. Use separate month and year columns for ambiguous dates. All worksheets can be selected, with a configurable header row.

Both clouds and festival posters share year-seen, genre/tag, city, venue and repeat-appearance filters. The popularity view uses current Last.fm listeners with logarithmic cloud sizing. Unavailable artists are excluded from popularity visuals, but retained in the archive. Genre filters use Last.fm community tags, which can also include eras and moods.

Open **Artist data**, enter a Last.fm API key, and fetch missing records. The key is kept in memory until the dialog closes and is sent only to Last.fm. Artist names are sent directly to Last.fm; files and concert details stay in the browser. Fetches are paced, cancellable, cached per artist and export their source, timestamp and match status. Review source links to confirm or exclude ambiguous artist matches. Live fetching requires a valid key and Last.fm availability/CORS support.

Venue review suggests only punctuation/spacing variants within the same city. Manual merging supports renamed venues; names are not authoritatively geocoded. Original venue values are retained alongside canonical names in the enriched Excel export.

Enriched Excel export preserves original imported column values and appends Encore fields. It exports all valid archive rows, independent of visual filters. Workbook formatting, formulas and skipped invalid rows are not preserved. Export notes explain metadata. SVG artwork and cleaned CSV exports are also available. Browser localStorage is device/origin specific, not cloud backup.

Sample concert history and audience/genre metadata are illustrative and clearly labelled; no Last.fm calls are made for the demo.

Spreadsheet parsing: vendored SheetJS CE 0.20.3 from the official cdn.sheetjs.com distribution (Apache 2.0). Fonts: Google Fonts (DM Sans, Space Grotesk, Barlow Condensed), with local fallbacks. Browser network access is only needed for optional fonts and artist enrichment; parsing is local.


## Combined location and date imports

A Location column can contain artist prefixes, venues, festivals and dates together. The mapper recognises this as **Combined location & date**. Select a century for two-digit years and a numeric date order before inference. Dedicated venue/city/date-part columns override matching inferred fields.

The review table groups identical descriptions (and identical mapped overrides), retaining one archive row per artist performance. It separates venue, event, city, day, month and year. Only complete dates populate Date seen; month-only and year-only observations keep their actual precision. Festival dates and physical sites are not invented. Venue/city suggestions are a local name dictionary, not authoritative geocoding.

Select an event to answer its specific questions. Confirm details, explicitly keep unknown fields, or keep unanswered questions flagged for later. Export is available before import. Reopen review at any time through **Gig archive → Review venue & dates**. The enriched Excel workbook retains original columns and comments, appends date precision, review status, inference notes and open questions, and retains nonimportable nonempty rows in a separate sheet. Completely empty rows are ignored.


## Restoring an enriched export

Use the regular spreadsheet upload and choose an Encore enriched XLSX or CSV. Encore recognises its own added columns and offers **Restore enriched archive**, bypassing inference and the initial review wizard. Saved canonical venues, cities, events, date precision, counts, review decisions, unknown fields, open questions and notes are restored alongside Last.fm listeners, play counts, tags, identity/source links, fetch timestamps and match decisions. Existing unanswered questions remain available through archive review. No Last.fm key or request is needed to reuse saved metadata.

Both older artist-data-only exports and venue/date exports are recognised. Re-export writes a single current set of Encore columns while preserving original source columns. New plain rows added to an enriched workbook still get normal inference. A workbook’s Rows needing attention sheet is retained on restoration. Append imports retain current artist metadata unless the incoming file supplies a saved record for the same artist. Conflicting artist records within one file use the latest fetch timestamp (last row on ties). API keys are never included in exports.


## Original data and festival defaults

Excel and enriched CSV exports retain original source columns, including the combined location/date field and comments, alongside Encore columns. CSV includes nonimportable rows marked with a zero import count so restoring it keeps them in the attention list; Excel retains them in the attention worksheet. Source cell formatting and formulas are not preserved.

Plain festival titles Reading YYYY / Reading YY map to venue/event Reading Festival, August and the title year. Benicassim, Benicasim and Benicàssim titles map to Benicasim Festival, July and the title year. Two-digit years use the chosen century. Exact days remain unknown. Dedicated mapped columns and saved enriched corrections take precedence over these user-specified defaults.
