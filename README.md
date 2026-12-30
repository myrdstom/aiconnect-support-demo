# AI Connect support demo

A customer support portal for a made-up headphone brand, Kestrel Audio. A customer describes a problem, and the
assistant finds their order, walks them through the right fix and, if that fails, arranges a simulated replacement
once they approve it.

Answers run on the visitor's own AI account through [AI Connect](https://github.com/tensorpass/aiconnect). The site
supplies the tools and the business rules, and holds no AI provider key.

**Try it:** https://effervescent-malasada-e53965.netlify.app

**Stack:** React and Vite on Netlify; Node.js, Express and Postgres on Railway; TypeScript throughout.

## What it is meant to show

- An AI assistant completing a business process, not only answering questions.
- Rules enforced by the server, whatever the model says.
- Customer approval before any action.
- The same tools working with OpenAI and Claude models.
- A developer view showing each tool call, its result and how long it took.

## Run it

You need Node.js 24 or later.

```bash
npm install
npm run dev
```

The site is at http://localhost:5173 and the backend at http://localhost:3001.

To talk to the assistant, connect an AI account in the chat: ChatGPT, Claude and others through the AI Wallet browser
extension, or an OpenRouter account with no install. TensorPass accounts and free answers also need a site key; copy
`frontend/.env.example` to `frontend/.env.local` and add it there.

Then press **Get help** beside a sample customer. Maya's headphones can be replaced, Tom's earbuds are out of warranty,
and Diego's were already replaced.

The backend creates and fills its own database in `backend/.data`. `npm run db:reset -w backend` puts it back to its
starting point; stop the backend first.

`npm run lint`, `npm run typecheck`, `npm test`, `npm run test:browser` and `npm run build` are the checks each pull
request runs. The browser tests use a scripted model, so they need no AI account; run
`npx playwright install chromium` once before them. `npm run lint` checks the formatting too, and `npm test` fails when
too little of the code is covered.

The tests in `e2e/wallet` install a small extension that stands in for AI Wallet, with a window of its own to approve
the site. They follow a visitor who connects it, asks, acts, and changes their mind in the wallet.

The backend's tests run on a Postgres inside the test process. To run them on a real server too, as CI does, set
`TEST_DATABASE_URL` to its address before `npm test -w backend`. Each test file makes a database of its own there and
removes it.

## Design

Read [the architecture](docs/ARCHITECTURE.md) for the design and the reasons behind it, and
[the findings](docs/AI_CONNECT_FINDINGS.md) for the AI Connect bug met on the way. To put it online, follow
[the deployment steps](docs/DEPLOYMENT.md). Pull requests go into `develop`, and `main` holds what has been released.

All customers, orders and products are fictional. Nothing is shipped, charged or sent.
