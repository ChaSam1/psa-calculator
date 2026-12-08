# Release gates

- [ ] Run all Node regression suites: `node run-tests.js`.
- [ ] Browser smoke, actual browser refresh and backup restore on a real origin.
- [ ] Desktop and mobile keyboard navigation, contrast and readable layout checks.
- [ ] Verify the deployed version and all modes on GitHub Pages.
- [ ] Collect independent human test sessions using COMMUNITY-TESTING.md; record abandoned sessions and adverse experiences too.
- [ ] Compare repeatability, comfort, performance and test burden without treating synthetic ground truth as human ground truth.
- [ ] Document unresolved limitations and retain the experimental label for unvalidated methods.

A release candidate is not evidence that these gates have been met. Do not label it stable until the maintainer has reviewed them.
