# Changelog

## Unreleased

Planned for 1.1.0.

### Added

- Add optional Apple Translation on the selected Mac with separate language checks, approved downloads and translation of selected passages.
- Keep Local AI Model and Cloud AI Model requests in the native view. Stop on cancellation or missing access without switching engines.
- Add English and Simplified Chinese controls, Chat guidance and paired-client tests.

### Upgrade

- Require Aides 0.8.1 for Apple host capability v1. Keep 1.0.0 on Aides 0.8.0. Review Area permissions after upgrade. No dataset migration is needed.

## 1.0.0

### Added

- Add explicit view-only translation of selected text with language detection, glossary and tone controls.
- Include English and Simplified Chinese messages and a Chat guide. No dataset migration is needed.
- Validate line IDs, alignment failures and selective retries against the isolated debug server.
- Add authorized TXT, DOCX and PDF inspection and separately approved new TXT and DOCX copies. Preserve original files.
- Exercise budget termination, incomplete usage reports, device and Area isolation, cancellation, stale approvals and retained exports.
- Deliver native form labels through the active Area locale catalog and recheck them after re-enabling the Area.
