# CSV Change Reviewer

Compare two CSV files by one or more key columns. Review added and removed records, changed cells, duplicate keys, and blank keys in a local browser. The interface is in Korean.

## Start

Try the [synthetic demo](https://wnwogks10-sketch.github.io/csv-change-reviewer/?demo=1) in your browser, or use the local copy below. The hosted page loads static files from GitHub Pages; selected CSV contents stay in your browser.

Download or copy this folder, extract it if zipped, and open `index.html` in a modern browser. Keep `core.js`, `presets.js`, `app.js`, and `experience.js` beside it. No installation, account, Python, API key, or server is required.

Click **가상 예제로 바로 보기** to try the synthetic example. It produces 1 added record, 1 removed record, 2 changed records, and 1 unchanged record.

To use your own files, select the earlier file under **이전 파일** and the later file under **이후 파일**. Choose key columns under **같은 항목을 찾을 기준 열**, select the non-key columns to compare, and click **비교하기**. A product code plus a location, for example, can form a composite key. Review **비교 제외** before using the results.

![Synthetic example](docs/preview.png)

## Feedback

Use the feedback helper at the bottom of the page. Choose a usage outcome, describe what helped or blocked you, and prepare the message. Copy it into the public GitHub [feedback form](https://github.com/wnwogks10-sketch/csv-change-reviewer/issues/new?template=feedback.yml). A GitHub account is required to submit an issue. If you do not have one, copy the text or save it as TXT and send it to the person who shared the tool.

Feedback is not sent automatically. The helper only includes fields you explicitly enter; it never attaches CSV contents, filenames, or comparison results. Do not share company or customer data or personal information. Refreshing or clearing the page removes the draft. See [CONTRIBUTING.md](CONTRIBUTING.md) for bug reports and code contributions.

## Replacing files

Replacing either CSV keeps your chosen keys and comparison columns when they are available in both files. The previous result is cleared; click Compare again after checking the selection. A missing key clears the key selection and asks you to choose it again. Missing comparison columns are named in the status message. New columns are not selected automatically. Clear and the synthetic example reset the selection. To reuse your choices after a reload, open **비교 설정 저장·불러오기** and click **현재 설정 저장**. The downloaded settings JSON contains the selected column names, whitespace option, and each file’s encoding and delimiter. On your next visit, select the two CSVs and the settings JSON, review the preview, click **설정 적용**, then **비교하기**. Both inputs must contain every selected column. A failed import leaves your current comparison intact. The full results JSON is a separate format.

## Comparison rules

Column names are exact and case-sensitive. Their order and row order can differ. Select UTF-8 or the browser's EUC-KR/CP949 decoder and explicitly choose comma, tab, or semicolon separation for each file. The first nonempty physical record contains headers. Empty or duplicate header names and inconsistent row widths are rejected. Quoted commas, doubled quotes, and quoted line breaks are supported. Spaces after a closing quote are rejected; use a well-formed CSV export.

Keys and values remain strings. `001` differs from `1`, and `1.0` differs from `1`. Dates and numbers are not inferred. Comparisons are case-sensitive. The optional **값의 앞뒤 공백 무시** setting trims both keys and compared values for matching while retaining original values in the report.

If any component of a key is blank or whitespace-only, that row is excluded. If a key repeats on either side, all occurrences on both sides are excluded, including a unique counterpart. The tool never chooses a duplicate arbitrarily. Key changes appear as removal and addition.

Unchanged means equal in the selected non-key columns. Unselected columns and columns present on only one side do not participate in cell comparisons. Added and removed columns are reported separately. Selecting no non-key columns performs an existence-only comparison. Nothing is merged into or written back to the original files.

## Reports

**차이 내역 CSV** downloads changed cells, whole added/removed rows, excluded rows, and schema changes. A changed cell occupies one row. Added, removed, and excluded records contain a JSON object in the before/after value field. Matching keys use a JSON array, preserving composite-key boundaries. Unchanged records are counted but not exported individually.

CSV output has a UTF-8 BOM. Formula-like cells are prefixed with an apostrophe to reduce spreadsheet formula execution risk, including negative-looking strings. This is a display export, not a byte-for-byte round trip or a guarantee across all spreadsheet programs. **전체 결과 JSON** preserves original strings, settings, counts, schema information, changes, and excluded rows. Reports contain input values; review them before sharing.

The interface displays the first 200 entries of each result view. Downloads contain the full result. Physical starting line numbers are used; multiline fields can make line numbers skip. Blank physical lines are ignored, but explicitly quoted empty records are retained and checked.

## Limits and privacy

Files are processed in browser memory. There are no upload endpoints, analytics, external fonts, external scripts, account connections, or persistent app storage. Local file processing was chosen to make the tool useful without sharing records with a service. Browser extensions, the operating system, and downloaded reports remain outside this tool's control.

Limits per file: 5 MB in the browser, 20,000 data rows, 200 columns, 500,000 total fields including headers, and 100,000 characters per cell. A comparison is stopped above 100,000 changed cells. Split larger files or select fewer columns. The app is intended for small operational extracts, not database-scale processing. XLSX, automatic type conversion, fuzzy matching, key renames, automatic merging, and accounting reconciliation are out of scope.

## Tests

Node.js 18 or later is needed only to run tests. There are no dependencies to install.

```sh
node --test
```

Tests cover CSV edge cases, identity rules, ambiguous keys, schema changes, selected-column behavior, original-data preservation, export escaping, limits, and row-count reconciliation. Synthetic fixtures are under `examples/`. A passing comparison does not establish that source data is correct or approved for use.

## Origin and contributions

Newly implemented with AI assistance for a general CSV comparison workflow. All bundled data is synthetic. No employer source code, internal formulas, customer records, or internal documents are included. The tool has not established external adoption.

To report a problem, provide a minimal synthetic example, key columns, selected comparison columns, encoding, delimiter, and expected result. Do not submit real customer or company records.

## License

[MIT](LICENSE).
