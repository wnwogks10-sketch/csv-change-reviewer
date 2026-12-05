# Contributing

Feedback from using the app is welcome. You do not need to write code.

## Try and report

Open the synthetic demo, review the changed, added, and removed records, then try a small CSV pair if you have records you are allowed to use. Tell us what task you tried, what happened, and what you expected. The in-app feedback helper formats only what you type; it does not attach your CSV or comparison results.

Use the [feedback form](https://github.com/wnwogks10-sketch/csv-change-reviewer/issues/new?template=feedback.yml). GitHub requires an account and publishes the issue. Without an account, copy or save the in-app feedback and send it to the person who shared the tool with you. Saving a text file does not send feedback to the maintainer.

Do not attach company or customer data, personal information, credentials, or private paths. Reproduce problems with a minimal fictional example. Include key columns, comparison columns, encoding, delimiter, browser, and expected versus actual behavior when relevant.

## Code changes

Discuss substantial changes in an issue before starting a large pull request. Keep changes focused on the reported problem. Run `node --test` with Node.js 18 or later and check the affected browser flow. There are no npm dependencies or build steps.

Preserve string values and row identity, reject ambiguous keys, invalidate stale exports, and keep data processing local. Avoid network dependencies and analytics. Do not include source-file values in feedback links, URLs, or telemetry.

Describe how you verified the change and disclose AI assistance. Tests and synthetic examples are not evidence of external adoption. Contributions are provided under this repository's MIT license.
