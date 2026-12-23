# Translator development

Read README.md, the manifest, connector, Skill, page, locales, tests, changelog and pinned workflows before editing. Check the matching schemas/v1, specifications/v1 and sdk/typescript in Aides-Project/components. Keep schema 1, presentation 4, host capability versions 1 and minimum Aides 0.8.0. Update both workflow pins together after upstream publication.

- Keep runtime files under component/. Keep tests, synthetic fixtures and instructions outside. Preserve the MIT notice. Never store secrets, real passages, user identifiers or real model credentials in fixtures.
- Translation is an explicit view action only. Keep model and destination empty until the user chooses. Use closed input and output schemas, declared effects and host-approved references. The native form owns temporary user input. Never generate on page load, in Chat, in scripts or in the background.
- Check selection, token budgets, usage reporting, denied access, malformed responses, cancellation, retries and revocation in a disposable Debug workspace with a mock model. Verify English and Simplified Chinese coverage and English fallback in a temporary third locale. Preview normal, empty, denied and error states.
- Run the README checks in a clean checkout. Review inspect output, the final ZIP and SHA-256. Test the archive, Area isolation, updates and removal before requesting release. Document changes, compatibility, migration, conflict detection, rollback and retention. Never publish, tag or push as part of a test. Production requires the official signed catalog.
