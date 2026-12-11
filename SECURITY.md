# Security

## Reporting a problem

If you find a security problem, please don't open a public issue. Report it privately through GitHub's [private vulnerability reporting](https://github.com/Paul-Apo/Shadha/security/advisories/new) for this repository.

Please include what you found, how to reproduce it, and what impact you think it has. We'll reply as soon as we can and let you know when it's fixed.

## What data Shada handles

- **Visitors:** Shada collects no personal data from visitors. It doesn't ask for names, phone numbers or email addresses, and it has no visitor accounts. A visit is stored as an anonymous session with a random recap link, plus anonymous counts such as "product viewed".
- **Voice:** a visitor's voice is sent to OpenAI to understand and answer them. Shada itself does not record or store audio.
- **Makers:** makers' products, stories and contact details are shown only after the maker approves them. Each contact channel stays hidden until the maker switches it on and gives consent, and a maker can switch it off again at any time.
- **Payments:** Shada takes no payments. Visitors pay the maker at the counter.

## How secrets are handled

- API keys (OpenAI, the Supabase service role key) live only on the server, in environment variables. They are never sent to the browser or committed to this repository. The kiosk gets a short-lived session key for each visit instead.
- Only `.env.example` files with empty values are committed. Real `.env` files are git-ignored.
- Every commit is scanned for secrets with [gitleaks](https://github.com/gitleaks/gitleaks), both locally in a pre-commit hook and in CI.
- The database uses row-level security, so anonymous clients can't read or change data directly.
