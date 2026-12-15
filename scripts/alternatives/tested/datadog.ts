// /alternatives/datadog/: five Datadog alternatives, installed and measured on December 11 and 13, 2026.
// Every number comes from that run (the demo shop and the RAM sampler are in shop/).
import type { Tested } from "./render.ts";

const shot = (file: string, alt: string, caption: string) => ({ src: `/alternatives/datadog/${file}.webp`, width: 1280, height: 800, alt, caption });

export const datadog: Tested = {
  title: "5 open-source Datadog alternatives we ran and measured (2026) · Stard",
  description: "We ran Coroot, SigNoz, OpenObserve, Grafana and Netdata against the same broken demo shop. RAM, setup time, screenshots, and which tool raised the alarm by itself.",
  h1: "Open-source Datadog alternatives, tested on the same broken shop",
  sub: "We installed five on one laptop in December 2026 and pointed each at a small web shop where 15% of checkouts fail.",
  picks: [
    { when: "You want answers without touching your code", pick: "<a href=\"#coroot\">Coroot</a>. Found every service by itself and opened an incident for the failing checkout in about 3 minutes." },
    { when: "You want the closest thing to Datadog APM", pick: "<a href=\"#signoz\">SigNoz</a>. The trace view we liked best, and the most RAM: 1.2 GB." },
    { when: "You want logs, metrics and traces from a single container", pick: "<a href=\"#openobserve\">OpenObserve</a>. Our data was on screen 15 seconds after the install command." },
    { when: "You already know Prometheus, or want to build your own dashboards", pick: "<a href=\"#grafana-prometheus-loki\">Grafana + Prometheus + Loki</a>. 519 MB for three containers, and you wire them together." },
    { when: "You only need to watch servers and containers", pick: "<a href=\"#netdata\">Netdata</a>. 186 MB, with 60 alert rules already running." },
  ],
  surprise: "Coroot was the only tool that raised an alarm before we configured anything. SigNoz, OpenObserve and Grafana all had the failed checkouts on screen, but each started with zero alert rules, so somebody had to go and look. Netdata had alert rules for the machine and showed nothing wrong with the shop.",
  stay: "Stay on Datadog if nobody on your team wants to run and upgrade a monitoring server, and the bill is fine. SigNoz, OpenObserve and Grafana also sell hosted versions, which we did not test.</p><p>For comparison, on <a href=\"https://www.datadoghq.com/pricing/list/\">Datadog's price list</a> (read December 13, 2026, billed annually) a host costs $15 a month for infrastructure plus $31 for APM. Logs can cost more than the host: our small shop writes about 65 million log lines a month at this pace, and indexing all of them for 15 days at $1.70 per million comes to roughly $110 a month before ingest fees.",
  tools: [
    {
      repo: "coroot/coroot", name: "Coroot", version: "1.30.1", license: "Apache 2.0", install: "https://docs.coroot.com/installation/docker/",
      cells: [{ state: "yes", text: "Opened an incident" }, { mb: 883, bar: true }, { mb: 794 }, "5", { seconds: 138 }, { state: "yes", text: "From containers" }, { state: "some", text: "Per service" }, { state: "yes", text: "Ready on install" }],
      verdict: "The only tool that told us checkout was broken before we asked.",
      image: shot("coroot", "Coroot's application list for the demo shop: shop-checkout-1 is marked red with 15% errors, storefront shows 3%, and the Incidents menu has one open incident.", "Coroot after 14 minutes. Nobody configured the 15% error rate, the postgres detection or the open incident."),
      body: [
        "We pasted the documented one-line install and started the shop with no instrumentation at all. Coroot reads traffic from the Linux kernel with eBPF, so all five shop containers appeared by name, including the Postgres database, and the service map had the right arrows between them.",
        "About three minutes after the shop started, an incident called \"Elevated error rate\" opened on checkout, with 15% of requests failing. The default target is 99% of requests succeeding, and you can change that per service.",
      ],
      annoyance: "The Traces page in the menu stays empty until you add OpenTelemetry. The eBPF traces exist, but you have to open each service and find the Tracing tab. The agent also runs as a privileged container, and some security teams will refuse that.",
    },
    {
      repo: "SigNoz/signoz", name: "SigNoz", version: "0.154.0", license: "MIT, except the ee/ and cmd/enterprise/ folders", install: "https://signoz.io/docs/install/docker/",
      cells: [{ state: "yes", text: "15.5% on checkout" }, { mb: 1201, bar: true }, { mb: 669 }, "5", { seconds: 109 }, { state: "yes", text: "OpenTelemetry" }, { state: "yes", text: "OpenTelemetry" }, { state: "no", text: "None to start" }],
      verdict: "The closest to Datadog APM, and the hungriest of the five.",
      image: shot("signoz", "A SigNoz trace of one failed purchase: a flame graph and a waterfall of 16 spans across storefront, catalog and checkout, with the three failing spans in red.", "One failed purchase in SigNoz. The red bars lead straight to the checkout service."),
      body: [
        "The service list had the right numbers with no setup beyond pointing the shop's OpenTelemetry exporter at SigNoz: 15.52% errors on checkout, 3.10% on storefront. Clicking into a failed purchase gave us the flame graph above, which was the quickest route to the cause for us.",
        "Most of the memory goes to ClickHouse, the database underneath, which used 951 MB of the 1.2 GB. The first services took 90 to 109 seconds to show up after the install command, in two runs.",
      ],
      annoyance: "A fresh install starts with zero dashboards and zero alert rules. The Key Operations table on each service also counts internal spans by default, so the top entry for our storefront was \"middleware - patched\" until we noticed the Entrypoint Spans switch.",
    },
    {
      repo: "openobserve/openobserve", name: "OpenObserve", version: "1.2.0", license: "AGPL 3.0", install: "https://openobserve.ai/docs/getting-started/",
      cells: [{ state: "yes", text: "553 error traces" }, { mb: 664, bar: true }, { mb: 435 }, "1", { seconds: 15 }, { state: "yes", text: "OpenTelemetry" }, { state: "yes", text: "OpenTelemetry" }, { state: "no", text: "None to start" }],
      verdict: "Logs, metrics and traces from a single docker run.",
      image: shot("openobserve", "OpenObserve's trace list for the demo shop: 17.8 thousand traces, 553 of them errors, with charts for rate, errors and duration above the list.", "OpenObserve after 15 minutes of shop traffic, with the 553 failed purchases one click away."),
      body: [
        "One container does the whole job, and sign-in works with the email and password from the command. The trace list opens with rate, error and duration charts, and the log page charts lines by level.",
        "Memory sat at 664 MB for most of the run and peaked at 1.0 GB. CPU use was the lowest of the five, under 3% of a single core.",
      ],
      annoyance: "Clicking Service Graph opened a full-window ad for the Enterprise edition, because the service graph is locked in the open-source build. The install page also defaults to the Enterprise image. For the AGPL build, we ran <code>public.ecr.aws/zinclabs/openobserve</code>.",
    },
    {
      repo: "grafana/grafana", with: ["prometheus/prometheus", "grafana/loki"], name: "Grafana + Prometheus + Loki", version: "13.4.0, 3.17.0, 3.7.11", license: "AGPL 3.0 (Grafana, Loki), Apache 2.0 (Prometheus)", install: "https://grafana.com/docs/loki/latest/setup/install/docker/",
      cells: [{ state: "yes", text: "582 error logs" }, { mb: 519, bar: true }, { mb: 493 }, "3", { seconds: 24 }, { state: "yes", text: "OpenTelemetry" }, { state: "no", text: "Needs Tempo" }, { state: "no", text: "None to start" }],
      verdict: "Steady on memory, and everything past the basics is yours to build.",
      image: shot("grafana", "Grafana's Logs Drilldown page with one row per shop service: log volume charts, 582 errors for checkout and for storefront, and the latest log lines.", "Grafana's Logs Drilldown groups the shop's logs by service. We wrote no queries for this page."),
      body: [
        "We wrote 19 lines of YAML to start the three containers and connect them, and took Loki's sample config as is. Prometheus and Loki both accept OpenTelemetry directly now, so the shop needed no collector in between.",
        "The Drilldown pages are a good surprise if you last tried Grafana years ago. We could browse logs by service and metrics by name right away. Memory barely moved under load, from 493 to 519 MB.",
      ],
      annoyance: "The dashboard list is empty on day one, and there are no traces until you add a fourth service, Tempo. The Traces page in the menu just says \"Datasource ${ds} was not found\".",
    },
    {
      repo: "netdata/netdata", name: "Netdata", version: "2.13.0", license: "GPL 3.0 agent, dashboard under Netdata's own NCUL1 license", install: "https://learn.netdata.cloud/docs/netdata-agent/installation/docker",
      cells: [{ state: "no", text: "Not visible" }, { mb: 186, bar: true }, { mb: 165 }, "1", { seconds: 9 }, { state: "no", text: "Needs sign-in" }, { state: "no", text: "Not in this setup" }, { state: "yes", text: "60 running" }],
      verdict: "The lightest of the five, and with default settings the failing checkouts never showed up.",
      image: shot("netdata", "Netdata's Containers page listing CPU, memory and network use for each demo shop container by name.", "Netdata's container view. CPU, memory and network for every shop container, and no sign that checkout is failing. Checkout shows 0% CPU because four purchases a second barely register."),
      body: [
        "Nine seconds after the docker run command we had live charts for the host. The shop's containers were listed by name too. With the shop running, Netdata used 186 MB, less than a sixth of SigNoz.",
        "By default, Netdata watches machines and containers. 60 alert rules were running out of the box, and none of them fired, because the host was fine while 15% of checkouts failed. Netdata also accepts OpenTelemetry data, which we did not test.",
      ],
      annoyance: "The first screen asks you to sign in to Netdata Cloud. The way past is a small \"Skip and use the dashboard anonymously\" link at the bottom of the page. The Logs tab then stays locked until you sign in and connect the agent.",
    },
  ],
  tableTitle: "What we measured",
  columns: ["Shows failed checkouts", "RAM, shop running", "RAM, idle", "Containers", "First useful screen", "Logs", "Traces", "Alert rules"],
  tableNote: "All five collected metrics. Less RAM is better. RAM is the median across all of a tool's containers. \"First useful screen\" counts from the install command, with the images already downloaded, until the shop's data is on screen (for Netdata, until the host's charts are).",
  untested: {
    "ClickHouse/ClickStack": "Logs, metrics, traces and session replay on ClickHouse. Formerly HyperDX.",
    "VictoriaMetrics/VictoriaMetrics": "Metrics database that accepts Prometheus data.",
    "thanos-io/thanos": "Long-term storage and a shared view for several Prometheus servers.",
    "VictoriaMetrics/VictoriaLogs": "Log database from the VictoriaMetrics team.",
    "parseablehq/parseable": "Logs, metrics and traces in a single server.",
    "jaegertracing/jaeger": "Tracing only.",
    "apache/skywalking": "APM with traces, metrics and logs.",
    "grafana/tempo": "Trace storage for Grafana, and the missing piece in the setup above.",
  },
  method: `<p>The shop is three small Node.js services and a Postgres database. A script sends 20 requests a second, one in five is a purchase, and 15% of purchases fail with "payment provider timed out". About 2% of product pages are slowed by 0.4 seconds. The <a href="https://github.com/armanckeser/stard/tree/main/scripts/alternatives/tested/shop">shop's code and our RAM sampler</a> are on GitHub.</p>
<p>Each tool ran alone on a fresh install, following the project's own Docker instructions. For Grafana we wrote a short compose file, since that setup combines three projects. We waited 5 minutes and sampled idle memory for 3. Then we started the shop, waited 10 minutes and sampled for 5. Memory comes from <code>docker stats</code>, from one run per tool. SigNoz, OpenObserve and Grafana received the shop's OpenTelemetry data. Coroot and Netdata got the shop with no instrumentation, since that is how they are meant to start.</p>
<p>The machine is a laptop with a Ryzen 7 5800H and Windows 11, with 8 GB of memory given to Docker. SigNoz, OpenObserve and Grafana ran on December 11, 2026, and Netdata and Coroot on December 13. Times in the screenshots are UTC, so some say December 12. Four of the tools ran in Docker Engine 29.10.2 nested in a container. Coroot's agent crashed there because that setup hides the host's network, so Coroot ran in an Ubuntu 24.04 virtual machine on the same laptop with 5 GB of memory. Compare Coroot's numbers with the others loosely.</p>
<p>This was one small workload, measured for under an hour per tool. We can't tell you how any of them behaves with a hundred hosts or a year of data.</p>`,
};
