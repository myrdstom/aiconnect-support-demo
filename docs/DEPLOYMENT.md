# Putting the demo online

The backend and its database run on Railway, and the site on Netlify. Anyone with the site's address
can open it.

Both publish the `main` branch, which only a release changes. Work is merged into `develop`.

## 1. Backend on Railway

1. Create a project with a Postgres database, and a service from this repository. Leave its root directory empty, since
   the backend is installed from the top of the repository.
2. In the service's settings:

   | Setting | Value |
   | --- | --- |
   | Branch | `main` |
   | Build command | `node --version`. There is nothing to build, and the usual command would build the site |
   | Start command | `npm run start -w backend` |
   | Health check path | `/health` |
   | Replicas | 1, since requests are counted in memory |

3. Add its variables:

   | Variable | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `RAILPACK_NODE_VERSION` | `24` |
   | `DATABASE_URL` | A reference to the database's own `DATABASE_URL` |
   | `WEB_ORIGIN` | The site's address, with no slash at the end. Until part 2 gives it, use `https://example.com` |

4. Give the service a public address.

These settings are kept in Railway because its settings file, `railway.json`, is being retired and is closed to new
services. The backend creates and updates its tables as it starts. It does not start in production without a database
and the site's address.

Request limits count visitors by the `X-Real-IP` header, which Railway writes itself, whatever a visitor sends.

## 2. Site on Netlify

1. Create a site from this repository. `netlify.toml` already has the build command, the folder and the page rule.
   Set the production branch to `main`, since Netlify may pick `develop`.
2. Add its variables. Both are public and end up in the page, so do not mark them as secret:

   | Variable | Value |
   | --- | --- |
   | `VITE_BACKEND_URL` | The backend's address, with no slash at the end. The build stops without it |
   | `VITE_TENSORPASS_SITE_KEY` | A key made for the site's address at https://plan.tensorpass.app/sites |

3. Put the site's address in the backend's `WEB_ORIGIN`, then deploy both again.

Netlify's previews of a pull request have addresses of their own, so the backend refuses them. Test changes locally.

## 3. Release

Open the repository's **Actions** tab, choose **Release**, and run it on `develop`. Pick **patch** for fixes, **minor**
for new features, or **major** for big or breaking changes. It repeats every check, moves `main` up to `develop` and
records the next version, with notes listing the pull requests in it. The first release is `v1.0.0`. Railway and
Netlify then publish `main`. Do this once before the first deployment too, so `main` is up to date.

Railway follows `main` only while its service is connected to this repository. A service that was uploaded with
`railway up` stays as it is until the next upload.

## 4. Check it

1. `/health` on the backend answers `{"status":"ok"}`.
2. A product page still opens after a reload.
3. In a browser without AI Wallet, **Get help** beside Maya gives an answer, and approving gives a case number.
4. `/developer` shows those tool calls, and the browser's console shows no blocked request.
5. Redeploy the backend. The case is still there, and the developer view still lists each order once.
6. From two networks, check in Railway's logs or with many quick requests that one visitor's limit does not stop the
   other.
