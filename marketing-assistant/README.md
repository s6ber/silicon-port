# Silicon Port Marketing Assistant

A reusable conversation engine and interactive browser prototype for e-commerce product management. Telegram is intentionally not connected yet.

## Run
- Public browser demo: open `marketing-assistant/` on the Silicon Port GitHub Pages site.
- Local: install Node.js 20+ and run `node marketing-assistant/server.mjs` from the repository root. Open http://127.0.0.1:8787.
- Tests: `node marketing-assistant/test.mjs`.

The demo starts with two fictional products. It stores approved changes in the current browser's localStorage. Reset demo restores the sample catalogue. Do not upload sensitive data. It does not modify the Silicon Port souvenir shop or any real store.

## Four workflows
1. Upload New Product: supplier link/PDF/text, photos (up to six), instructions, preview, change/approve.
2. Edit Product: search by name, SKU, barcode or URL; choose field; approve changes.
3. Update Stock: add/remove/set; confirm before writing.
4. Update Price: enter selling price and confirm.

In the public demo, PDF filenames and URLs are recorded but not fetched. Listing drafts are generated using a deterministic field parser, not an AI model. For example, enter each of Name, SKU, Category, Price, Stock and Description on its own line with a colon. Photos are compressed in the browser.

## Optional local AI mode
The local service can call an administrator-configured OpenAI-compatible chat-completions endpoint. Set environment variables before launching it. Never commit secrets, and never put them in the browser.

| Variable | Purpose |
| --- | --- |
| AI_ENDPOINT | Full trusted chat-completions API URL |
| AI_KEY | Server-side API credential |
| AI_MODEL | Model or deployment name |
| AI_AUTH_HEADER | Set to api-key for providers requiring that header; otherwise Bearer |
| SUPPLIER_HOSTS | Comma-separated exact trusted HTTPS supplier hostnames for source retrieval; no redirects |
| PORT | Optional local port (default 8787) |

For PDFs, install the Poppler `pdftotext` executable and put it on PATH. Local AI mode supports text-based PDFs under 5 MB; scanned PDFs require OCR or manually supplied text. Approved URLs are fetched as text/HTML; script-rendered or blocked sites may require pasted source text. The model receives supplier text and employee instructions, not photos. AI outputs must be reviewed. Price and stock are parsed from explicit employee instructions, never taken from the model. The catalogue still remains local to the browser. The AI service is loopback-only and is not suitable for public deployment.

## Telegram and production integration
`core.mjs` exports `assistant({store,generate,currency})`, which accepts channel-neutral events (`action`, `text`, `pdf`, `images`) via `dispatch(state,event)`. The result contains next state, message, action IDs/labels and optional product preview. The current synchronous catalogue adapter is for local demonstration. A future Telegram transport must map inline keyboard callbacks and media into events; persist per-user sessions server-side; authenticate authorised staff; verify Telegram webhook secret, deduplicate updates and implement secure media storage. A production catalogue adapter requires verified Abicart methods and an async interface or server-side caching with concurrency checks. Keep the public demo and production data strictly separate. Use Azure Key Vault, durable storage, audit logging, backups and explicit human approval before enabling real writes.

No Telegram token, Abicart token, live store or production AI provider has been connected. A production pilot requires integration tests, security review and a verified shop schema.
