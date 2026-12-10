# nycode-codemode on Cloudflare

This example has two Workers:

- **`sandbox/`** deploys `CodemodeSandboxDurableObject` as its own Worker, `nycode-codemode-sandbox`.
  Scripts run there, in a separate isolate.
- **`agent/`** has a `Session` Durable Object that owns the tools. It runs scripts through
  `RemoteCodemodeSandbox`, which keeps the tools and results in `Session` while the sandbox Worker
  runs the VM.

The [README of the package](../../README.md#usage-on-cloudflare-workers) explains why the
sandbox must be a separate Worker, and which limits apply.

## Try it locally

`@nycode/codemode` is a workspace of this repository and is not published to npm. In a checkout, run
`npm ci --ignore-scripts && npm run build` at the root: both Workers resolve the package through the root's
`node_modules`, and `npx` downloads Wrangler, which the repository does not install. Then start both Workers in one
process from this directory:

```sh
npx wrangler dev -c agent/wrangler.jsonc -c sandbox/wrangler.jsonc
curl -X POST http://localhost:8787 --data 'const n = await tools.count({ add: 2 }); text("n=" + n); return n'
```

## Deploy

Deploy the sandbox first, because the agent's binding refers to it by name:

```sh
(cd sandbox && npx wrangler deploy)
(cd agent && npx wrangler deploy)
```

The `agent` Worker runs the body of any POST request as a script, without authentication (`agent/src/index.ts`).
Its configuration has no routes, so `wrangler deploy` publishes it on a public `*.workers.dev` URL:
[`workers_dev`](https://developers.cloudflare.com/workers/wrangler/configuration/) defaults to `true` without routes.
Anyone who finds that URL can run scripts on your account. Put the Worker behind authentication, such as
[Cloudflare Access](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/#manage-access-to-workersdev),
or give it no public URL with `"workers_dev": false` and `"preview_urls": false` in `agent/wrangler.jsonc`, as the
sandbox Worker does.
