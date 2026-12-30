# Architecture

How the demo works, and why it is built this way. Checked against AI Connect 0.1.30.

## 1. Purpose

A customer says "my headphones won't charge". The assistant should:

1. Find their order.
2. Find the right troubleshooting guide and link to it.
3. If the steps fail, check whether they qualify for a replacement.
4. Ask for approval, then create a simulated replacement or support ticket.

**Not in scope:** real customer data, payments, emails, staff screens, a cart or checkout, user accounts, or a custom AI agent framework.

## 2. Overview

```mermaid
flowchart LR
    subgraph Browser
        UI[Support portal and chat]
        SDK[AI Connect<br/>conversation loop, guards, approval]
        W[AI Wallet]
        DEV[Developer view]
    end
    subgraph Netlify
        STATIC[React app files]
    end
    subgraph Railway
        MCP["/mcp<br/>MCP server"]
        REST["/api<br/>REST endpoints"]
        CORE[Business rules and guide search]
        DB[(Postgres)]
    end
    AI[Visitor's AI account<br/>OpenAI or Claude]

    STATIC -->|loads| UI
    UI --> SDK
    SDK <--> W
    W <-->|messages and tool requests| AI
    SDK -->|tool calls over HTTP| MCP
    SDK -.->|calls and timings| DEV
    UI -->|products, orders, guides| REST
    MCP --> CORE
    REST --> CORE
    CORE --> DB
```

### What calls the model

The visitor's browser does, using the visitor's own AI account. Our backend never calls a model:

1. AI Connect sends the question, our instructions and the tool list to AI Wallet, which calls OpenAI or Claude.
2. The model cannot run anything itself. It replies with a request, such as "call `lookup_order`".
3. AI Connect sends that request from the page to our MCP server, which runs ordinary code and returns a result.
4. AI Connect gives the result to the model, and repeats until the model has an answer.

Without the wallet, a visitor can sign in with OpenRouter or TensorPass, or use TensorPass's few free answers. Our
backend still calls no model. It sees the arguments of each tool call, and never the whole conversation.

## 3. Components

| Component | Where | Responsibility |
| --- | --- | --- |
| Support portal | Frontend | Product catalogue, product pages, guides, the sample customers and the visitor's cases |
| Chat | Frontend | AI Connect's React panel with our instructions, approval rules, order cards and case cards |
| Developer view | Frontend | Each tool call with its input, result, error and duration, recorded by a wrapper around AI Connect's MCP client |
| Data tables | Frontend | Read-only view of the sample orders and the visitor's own cases |
| MCP server | Backend | Tools for the model: validates input, limits requests, returns a clear result or error |
| REST API | Backend | Read-only data for the pages |
| Business rules | Backend | Plain functions for warranty and replacement eligibility, with no AI, HTTP or database code |
| Guide search | Backend | Splits guides by heading and ranks sections with BM25 keyword scoring |

**Stack:** TypeScript throughout. React and Vite for the frontend; Node.js, Express, Drizzle and Postgres for the
backend. Both live in this repository as npm workspaces.

## 4. Tools

| Tool | Input | Returns | Changes data |
| --- | --- | --- | --- |
| `lookup_order` | order number, email | items, purchase date, warranty end | No |
| `search_guides` | symptom, product (optional) | best sections with links | No |
| `check_replacement` | order number, email, item | eligible or not, with the reason | No |
| `request_replacement` | order number, email, item, fault | simulated case number | Yes, needs approval |
| `create_ticket` | order number, email, summary | simulated ticket number | Yes, needs approval |

AI Connect allows 6 model steps per question by default, the last without tools, and 8 tool calls. Search therefore
returns whole guide sections, so the model does not need a second call to read one.

## 5. Main flow

```mermaid
sequenceDiagram
    actor C as Customer
    participant P as Page (AI Connect)
    participant A as Customer's AI
    participant S as MCP server
    C->>P: My headphones won't charge (order, email)
    P->>A: question and tool list
    A-->>P: call lookup_order, search_guides
    P->>S: run both tools
    S-->>P: order, warranty, guide sections
    P->>A: results
    A-->>C: steps to try, with a link
    C->>P: I tried that, still dead
    P->>A: follow-up
    A-->>P: call check_replacement
    P->>S: check_replacement
    S-->>P: eligible, with the reason
    P->>A: result
    A-->>P: call request_replacement
    P->>C: approval card
    C->>P: approve
    P->>S: request_replacement
    S->>S: check eligibility again
    S-->>P: case number
    P->>A: result
    A-->>C: confirmation
```

## 6. Who enforces what

The model is treated as untrusted. It chooses which tool to call, but it cannot grant itself anything.

| Rule | Enforced by |
| --- | --- |
| Which tool to use, how to explain it | The model, guided by instructions |
| Showing a card before an action | AI Connect approval rules, in the browser |
| Order details need the matching email | Server |
| Replacement eligibility | Server, checked again when the replacement is requested |
| Valid input and request limits | Server |

**The approval card protects the customer from the model, not the server from an attacker.** It runs in the browser,
and anyone can call a public MCP address directly. That is acceptable here because actions are simulated and
the server repeats its checks. A production version would need signed-in customers, and could use AI Connect's second-factor approval
tokens, which the server can verify.

## 7. Failures

| Case | Behaviour |
| --- | --- |
| Wrong order number or email | One identical message for both, so nobody can test which orders exist |
| No matching guide | Says so and offers a ticket, without inventing steps |
| Not eligible | Gives the server's reason and offers a ticket |
| Customer declines | Nothing runs, and the assistant does not ask again unless told to |
| Tool error or timeout | Clear error in the chat and developer view; actions are never retried automatically |
| Same action sent twice | Same case number returned (section 8) |

## 8. Data

| Table | Holds |
| --- | --- |
| `products` | 30 products in six categories, with price, specs and warranty length |
| `customers` | 6 sample customers and about 200 background customers |
| `orders`, `order_items` | Purchases, linked to customers and products |
| `cases` | Replacements and tickets, each with the visitor session that created it |

**Seed data.** Products and the six sample customers are written by hand, because each sample customer has to show a
specific outcome. Faker fills in the background customers and orders, with a fixed seed and reference date so tests
are repeatable. All emails use `example.com`. Purchase dates are relative to the day the data is seeded, and warranty
end dates are calculated from them.

**Local and tests** use PGlite, which runs Postgres inside Node. **Production** uses Postgres on Railway.

**Visitor sessions.** The browser creates a random session ID and sends it with each request. A visitor sees only
the cases from their own session, and one visitor's replacement does not block another's. This separates demo
visitors; it is not a login.

**Duplicates.** Browsers can resend a request when a connection drops, and AI Connect sends an idempotency key with
each tool call for this. The database enforces two unique constraints: one case per idempotency key, and one
replacement per order item in a session. A repeat returns the existing case.

**Clean-up.** Cases older than 24 hours are deleted, so visitors' text is not kept.

## 9. Security and privacy

- No AI provider key exists in the project. The TensorPass site key is public by design.
- The database URL is the only backend secret, and is held in Railway's settings.
- The frontend and backend have different addresses, so the backend accepts browser requests only from the frontend's
  address (CORS). This does not stop calls made outside a browser, so the server's own checks still matter.
- Inputs have strict schemas and length limits, and request bodies are capped.
- Requests are limited per visitor address. The counter is in memory, which is exact for one backend instance; running
  several would need a shared store.
- The page tells visitors to use the sample customers only. The AI provider receives the conversation, and AI
  Connect's docs say free answers may be used to train models.
- AI Connect's guards limit links to allowed hosts and mark tool results as data, not instructions. They also block
  images in written answers, so product photos appear only in cards drawn by our own code.

## 10. Testing

| Level | Covers |
| --- | --- |
| Unit | Warranty limits, eligibility, seed data, search ranking |
| Database and API | Constraints, session separation, REST responses, CORS and request limits |
| MCP | Every tool through a real MCP client: valid, invalid, oversized and repeated calls |
| Browser | Full conversations with scripted model replies: approve, decline, tool failure, reload, mobile, keyboard |
| Model evaluation | About 15 conversations on one OpenAI and one Claude model, scored on tool choice, rule-following and links |

All but the last run on every change without an AI account. The evaluation needs real accounts, so it is run by hand. The live demo has been tried by hand with a real AI account and works. The scored comparison across the two models is still to be done.

## 11. Decisions

| Decision | Reason | Alternative |
| --- | --- | --- |
| Support portal | AI Connect's own examples are bookshops | A store would look like a copy |
| Separate frontend and backend | Static files suit Netlify; a long-running Node service suits Railway | One Next.js app: no CORS, but a less distinct backend |
| Express | Widely known, and supported by the MCP SDK | Fastify |
| Postgres | Cases can be looked up, and duplicates are prevented by the database | Files in the project |
| AI Connect's own loop | It is what the demo exists to show | A custom loop or OpenCode |
| Keyword search | Small set of guides, no key or extra service, easy to test | Embeddings, if wording mismatches hurt results |
| Free-licence photos, stored in the project | Realistic, and no dependency on another site | Illustrations |

## 12. Layout

```text
backend/
  src/domain/     warranty and replacement rules
  src/support/    what a customer can do: find an order, ask for a replacement, open a ticket
  src/catalogue/  the products, sample customers and orders the pages show
  src/guides/     guide content and search
  src/mcp/        MCP tools
  src/http/       REST endpoints, CORS, request limits
  src/db/         schema, connection, seed data
  migrations/     the database's changes, in order
frontend/
  src/pages/      support, products and guides
  src/features/
    support/      getting help, connecting an AI, and the chat with its cards and approval
    developer/    developer view: tool calls and data
  src/components/ parts used in several places
  src/services/   requests to the backend
  src/lib/        small helpers
  src/styles/     theme (colours, sizes, movement) and the styles of each area
  public/photos/  photos, each in three sizes, with their credits
e2e/              browser tests with scripted model replies
docs/             architecture, deployment, AI Connect findings
```
