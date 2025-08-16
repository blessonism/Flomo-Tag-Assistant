# FlomoTag AI

AI-powered tag management for flomo notes. This Chrome extension recommends relevant tags, consolidates redundant ones, and enables bulk tag operations — all powered by OpenAI.

## Features
- Smart tag recommendations from note content (with confidence scores and reasons)
- Redundant tag consolidation (detect similar/duplicate/spelling variants)
- Bulk tag operations with progress, undo, and error recovery
- Caching, rate limiting, and robust error handling

## Requirements
- Chrome 91+
- A flomo account
- OpenAI API key (BYOAPI)

## Installation
1) Clone and install
```
git clone https://github.com/your-username/flomotag-ai.git
cd flomotag-ai
npm install
```

2) Development options
- Option A: Load unpacked in Chrome
  - Build/lint/test (optional): `npm run build`
  - Open chrome://extensions
  - Enable Developer mode
  - Load unpacked and select the project folder

- Option B: Use web-ext (for quick iteration)
  - `npm run dev`

3) Configure OpenAI
- Click the extension icon → Options
- Enter your OpenAI API key
- Optionally set API endpoint and model

## Usage
1) Visit https://flomoapp.com and sign in
2) The extension UI will appear on supported pages
3) Use Smart Recommendations to analyze selected notes and apply tags
4) Use Tag Consolidation to review and merge similar tags
5) Use Bulk Operations to add tags to multiple notes at once

## Configuration
- API Key: Required to call OpenAI
- Endpoint: Customizable (default: https://api.openai.com/v1)
- Model: Configurable (default: gpt-4o)
- Rate limit: Per-minute API call cap
- Confidence/Similarity thresholds: Tune recommendation quality and consolidation sensitivity
- Cache policy: Expiration, size limit, and manual clear

## Scripts
- `npm run dev` — Run with web-ext
- `npm run build` — Lint + test
- `npm run lint` — ESLint
- `npm run lint:fix` — ESLint with fixes
- `npm test` — Jest test suite
- `npm run test:watch` — Jest watch mode
- `npm run package` — Build a distributable with web-ext (outputs to `dist/`)

## Project Structure
```
manifest.json            # Extension configuration (MV3)
background/              # Service worker and core logic
  main.js                # Entry & message routing
  openaiService.js       # OpenAI integration (default model: gpt-4o)
  tagAnalyzer.js         # Tag analysis and similarity
  cacheManager.js        # Caching
  batchProcessor.js      # Bulk operations
  storageManager.js      # Storage & configuration
  errorHandler.js        # Error handling
content/                 # Content scripts & UI injection
popup/                   # Popup UI
options/                 # Options page
assets/                  # Icons & resources
tests/                   # Jest tests
```

## Permissions
- `storage`, `activeTab`, `scripting`
- Host permissions: `*://flomoapp.com/*`, `*://*.flomoapp.com/*`

## Testing
- Run all tests: `npm test`
- With coverage: `npm test -- --coverage`
- Specific file: `npm test -- tests/tagAnalyzer.test.js`

## Privacy & Security
- BYOAPI: Your OpenAI key stays on your machine (stored locally by the browser)
- No persistent storage of note content
- HTTPS for all API calls
- Minimal permissions and data collection

## Troubleshooting
- Extension fails to load
  - Ensure Chrome supports Manifest V3 and Developer mode is on
  - Check extension console logs (chrome://extensions → details → Inspect views)
- OpenAI errors
  - Verify API key and network
  - Check usage limits/quotas
- Recommendations feel off
  - Adjust confidence/similarity thresholds
  - Ensure enough existing tags and note quality

## License
MIT

## Acknowledgements
- OpenAI — LLMs powering recommendations and analysis
- flomo — Fantastic note-taking product
- Chrome Extensions community — Guides and tooling

