# Engine comparison: 0.88.1 → 0.90.0

The adapter, optional peer and engine lock now map to 0.90.0. The host build
pin remains 1.202611.1. Standalone tool placement is additive from 1.202611.4;
the local transcript fixture uses Pi Web 1.202612.4 (`57a48a4b`).

## Artifact evidence

`planUpstreamProposal` selected the highest non-deprecated stable version and
verified both npm tarballs against their SHA-512 metadata, including the old lock.
`writeMapping` applied that plan. No engine install, scripts or module execution.
Integrity does not attest publisher identity or provenance.

| Exact registry artifact | SHA-256 |
| --- | --- |
| [0.88.1](https://registry.npmjs.org/pi-subagents/-/pi-subagents-0.88.1.tgz) | `4478ef8087579c1bc2638bb1ad533038af31f0e243439dfdc21f9ae94bdba561` |
| [0.90.0](https://registry.npmjs.org/pi-subagents/-/pi-subagents-0.90.0.tgz) | `99ffc533c211ed9425b0b6941e7500615cae77109e68551b8de833de39a3460a` |

Compared the published `bundle/*.js` in sorted path order, concatenating blocks
by `// …ts` source marker. These blocks matched byte for byte:
`src/extension/rpc.ts`, `src/runs/background/inspect-rpc.ts`,
`src/runs/shared/async-status-projection.ts` and `src/slash/subagent-cost.ts`.
The public execution change permits a concurrency override for named workflows;
the adapter needs no new launch fields. Matching blocks do not imply identical
runtime behavior of their dependencies.

## Changes and upgrade cautions

- **0.89.0:** Progress and workflow child rows can include `sessionFile`.
  The adapter ignores these fields rather than treating a path as permission
  to open a transcript. A regression test covers both projections. Failed,
  paused or stopped workflows can remove a previous file at the requested
  output path; use dedicated output destinations.
- **0.89.1–0.89.2:** Unreadable active status can remain active, workflow
  reconciliation can recognize an unobserved exit, and placed-run controls,
  tool availability and labels changed. Preserve reported state and exact-run
  evidence separately. The prior paused-roster discrepancy was not retested.
- **0.90.0:** Labels and foreground lifecycle events do not grant new control
  authority. The adapter still uses the RPC snapshot and jobs-changed signal.
  Eligible finished workflows and children now expire after 30 days; preserve
  needed history separately. To prevent session uploads, configure the engine's
  `disabledFeatures: ["session-sharing"]` (a saved sharing-enabled launch can
  then refuse resume). Secret Gists are unlisted, not private. No sharing
  policy is changed by installing the adapter.

## Local validation only

Node 24.20.0: typecheck, `npm test` (196 passed), build, `pack:release` and
`verify:release -- --tarball artifacts/compn3rd-pi-web-subagents-0.90.0.tgz`
passed. An initial four-worker run hit the pre-existing 20 ms activity-watch
timing assertion; serial and default runs passed without changing that test.
Chromium passed the built-adapter fake-peer suite and both transcript widths
(1240 and 390 px). Management calls also stay visible and can make chat longer.
See README for rerun commands. This is not live Pi Web, Pi SDK or engine
acceptance, and does not establish feature parity or a fix for old runtime issues.
