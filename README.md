# AI Connect support demo

A customer support portal for a made-up headphone brand, Kestrel Audio. A customer describes a problem, and the
assistant finds their order, walks them through the right fix and, if that fails, arranges a simulated replacement
once they approve it.

Answers run on the visitor's own AI account through [AI Connect](https://github.com/tensorpass/aiconnect). The site
supplies the tools and the business rules, and holds no AI provider key.

**Status:** design stage. The application is not built yet. The work is tracked in this repository's issues.

**Stack:** React and Vite on Netlify; Node.js, Express and Postgres on Railway; TypeScript throughout.

## What it is meant to show

- An AI assistant completing a business process, not only answering questions.
- Rules enforced by the server, whatever the model says.
- Customer approval before any action.
- The same tools working with OpenAI and Claude models.
- A developer panel showing each tool call, its result and how long it took.

Read [the architecture](docs/ARCHITECTURE.md) for the design and the reasons behind it.

All customers, orders and products are fictional. Nothing is shipped, charged or sent.
