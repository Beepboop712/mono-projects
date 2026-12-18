# Running on a real device

`certkit run` drives desktop browser engines. A TV, set-top box or streaming stick is driven
by a person: open a URL in the device's browser and the suite starts by itself.

Be clear about the state of this: **version 0.1 has not been run on a physical TV yet.** The
device page is written to give it the best chance: ES5 syntax, no build step, no
dependencies, large type, nothing that needs a pointer. Option A below has been exercised
from a desktop browser acting as the device, including over a LAN address. Option B has only
been exercised from localhost (the page running without a collector), not from a real https
host. What happens on real hardware is the first open question in the roadmap.

There are two ways to do it, and in 0.1 each gives up something.

## Option A: collector on your network

Best for a first look, and for everything except DRM.

```bash
node bin/certkit.mjs serve --lan
```

The command prints one address per network interface. Type the one on the same network as
the device into the device's browser, changing the label to the model you are testing:

```
http://<your-computer-address>:8787/?profile=hd-baseline&collector=1&label=living-room-tv
```

When the suite finishes, the device shows its scorecard, the collector prints the verdict,
and a result file and an HTML scorecard are written to `reports/`.

**What you give up.** Browsers only expose the DRM API (EME) on secure origins, and a plain
http address on your network is not one. On a current browser the result is:

- EME-001 is reported as an error, with a note saying why.
- EME-002, EME-003 and EME-004 are not run.
- The verdict is INCOMPLETE, not NOT CERTIFIED. The other 26 tests are scored normally.

Some older TV browsers predate that rule and will run the DRM tests over http.

Only use `--lan` on a network you trust. The collector accepts a report from anyone who can
reach it. It validates what it receives and never executes it, but it will write a result
file for each report.

## Option B: host the suite over https

Best for a complete run, including DRM.

The `suite/` folder is a self-contained static site. Put it on any https host. With GitHub
Pages, enable Pages for the repository and open:

```
https://<your-account>.github.io/<your-repository>/suite/?profile=hd-baseline&label=living-room-tv
```

All 30 tests run and the device shows the full scorecard.

**What you give up.** There is no collector in this mode, so the result stays on the device.
The page offers the report as a JSON download, which works on a desktop or phone and is not
practical on a TV. If you do get the file, score it with:

```bash
node bin/certkit.mjs evaluate certkit-report-<run>.json --html scorecard.html
```

## Why not both

An https page is not allowed to post to an http collector (browsers block it as mixed
content), and a TV will not accept a self-signed certificate without prompts that many TV
browsers cannot show.

Getting evidence off the device is the hard part of on-device certification, and it is the
main gap in 0.1. The planned fix is a small hosted collector reached over https: the device
shows a short pairing code, the tester types it into the CLI, and the report lands in the
tester's results folder.

## URL parameters

| Parameter | Meaning |
| --- | --- |
| `profile` | Profile id. `hd-baseline` (default), `uhd-hdr-premium` or `dev-smoke`. |
| `label` | Name of the device under test. Use one label per model so `certkit stats` can tell them apart. |
| `collector` | `1` to post the report to the collector that served the page. |
| `only` | Comma-separated test ids, to re-run one test and whatever it needs. |

## If the page does not load

- **Blank page.** The browser may be too old to parse the scripts. Every file under `suite/`
  is ES5, so this would be a finding worth recording.
- **"The suite could not start".** The page shows the reason. The usual one is a missing
  Promise implementation, which is itself a failure of PLAT-001.
- **Stuck on one test.** Each test has its own timeout, between 8 and 30 seconds. A test that
  hits it is reported as an error and the suite moves on.
