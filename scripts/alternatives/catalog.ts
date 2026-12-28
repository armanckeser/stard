// The hand-checked part of the /alternatives/ pages: which repos replace which product
// or repo, and on which platforms. Every number on the pages (stars, license, last
// push, health) comes from GitHub when scripts/alternatives/refresh.ts reads them.

/** A repo, the platforms people run the repo on, and an optional honest caveat. */
/** `group` sorts a long list by the job each pick does (metrics, logs, traces). */
export type Pick = { repo: string; platforms: string; note?: string; group?: string };

export type Product = { slug: string; name: string; kind: string; picks: Pick[] };
export type DeadRepo = { repo: string; job: string; notice?: string; picks: Pick[] };
export type LicensedRepo = { repo: string; title: string; job: string; license: string; picks: Pick[] };

const WEB = "Web, self-hosted";
const DESK = "Windows, macOS, Linux";
const ALL = "Web, desktop, mobile";
const LIB = "Library";

export const PRODUCTS: Product[] = [
  { slug: "notion", name: "Notion", kind: "notes, docs and wikis", picks: [
    { repo: "AppFlowy-IO/AppFlowy", platforms: ALL },
    { repo: "toeverything/AFFiNE", platforms: ALL },
    { repo: "anyproto/anytype-ts", platforms: DESK, note: "Anytype ships under the Any Source Available License, which the OSI does not approve." },
    { repo: "outline/outline", platforms: WEB, note: "Outline uses the Business Source License. Self-hosting is free, and the OSI does not approve the license." },
    { repo: "docmost/docmost", platforms: WEB },
  ] },
  { slug: "plex", name: "Plex", kind: "a home media server", picks: [
    { repo: "jellyfin/jellyfin", platforms: "Self-hosted server, apps for TV, web, mobile" },
    { repo: "xbmc/xbmc", platforms: "Windows, macOS, Linux, Android, TV boxes", note: "Kodi plays media on one device; pair Kodi with a file share for a server setup." },
    { repo: "navidrome/navidrome", platforms: WEB, note: "Music only." },
  ] },
  { slug: "evernote", name: "Evernote", kind: "note taking", picks: [
    { repo: "laurent22/joplin", platforms: ALL },
    { repo: "TriliumNext/Trilium", platforms: "Desktop, self-hosted web" },
    { repo: "siyuan-note/siyuan", platforms: ALL },
    { repo: "usememos/memos", platforms: WEB },
    { repo: "standardnotes/app", platforms: ALL },
  ] },
  { slug: "1password", name: "1Password", kind: "a password manager", picks: [
    { repo: "bitwarden/server", platforms: "Self-hosted server, apps for every platform" },
    { repo: "dani-garcia/vaultwarden", platforms: "Self-hosted server, works with Bitwarden apps" },
    { repo: "keepassxreboot/keepassxc", platforms: DESK },
    { repo: "passbolt/passbolt_api", platforms: WEB },
  ] },
  { slug: "slack", name: "Slack", kind: "team chat", picks: [
    { repo: "mattermost/mattermost", platforms: ALL },
    { repo: "RocketChat/Rocket.Chat", platforms: ALL },
    { repo: "zulip/zulip", platforms: ALL },
    { repo: "element-hq/element-web", platforms: ALL },
  ] },
  { slug: "figma", name: "Figma", kind: "interface design", picks: [
    { repo: "penpot/penpot", platforms: WEB },
    { repo: "GraphiteEditor/Graphite", platforms: "Web, desktop", note: "Graphite focuses on vector and raster art more than app screens." },
    { repo: "excalidraw/excalidraw", platforms: "Web", note: "A whiteboard for sketches and wireframes." },
  ] },
  { slug: "zapier", name: "Zapier", kind: "workflow automation", picks: [
    { repo: "activepieces/activepieces", platforms: WEB },
    { repo: "n8n-io/n8n", platforms: WEB, note: "n8n uses the Sustainable Use License. Self-hosting is free, and the OSI does not approve the license." },
    { repo: "windmill-labs/windmill", platforms: WEB },
    { repo: "huginn/huginn", platforms: WEB },
    { repo: "node-red/node-red", platforms: WEB },
  ] },
  { slug: "airtable", name: "Airtable", kind: "spreadsheet databases", picks: [
    { repo: "nocodb/nocodb", platforms: WEB, group: "Spreadsheet databases" },
    { repo: "baserow/baserow", platforms: WEB, group: "Spreadsheet databases" },
    { repo: "apitable/apitable", platforms: WEB, group: "Spreadsheet databases" },
    { repo: "gristlabs/grist-core", platforms: "Web, self-hosted, desktop", group: "Spreadsheet databases", note: "Grist adds Python formulas to a spreadsheet." },
    { repo: "teableio/teable", platforms: WEB, group: "A spreadsheet over Postgres" },
    { repo: "mathesar-foundation/mathesar", platforms: WEB, group: "A spreadsheet over Postgres", note: "Opens an existing Postgres database as tables you can edit." },
  ] },
  { slug: "trello", name: "Trello", kind: "kanban boards", picks: [
    { repo: "wekan/wekan", platforms: WEB },
    { repo: "kanboard/kanboard", platforms: WEB },
    { repo: "plankanban/planka", platforms: WEB, note: "Planka 2 moved to the Planka Community License, which the OSI does not approve." },
    { repo: "makeplane/plane", platforms: WEB },
  ] },
  { slug: "jira", name: "Jira", kind: "issue tracking and project management", picks: [
    { repo: "makeplane/plane", platforms: WEB },
    { repo: "opf/openproject", platforms: WEB },
    { repo: "hcengineering/platform", platforms: "Web, desktop, self-hosted" },
    { repo: "Leantime/leantime", platforms: WEB },
    { repo: "taigaio/taiga-back", platforms: WEB },
  ] },
  { slug: "dropbox", name: "Dropbox", kind: "file sync and sharing", picks: [
    { repo: "nextcloud/server", platforms: "Self-hosted, apps for desktop and mobile" },
    { repo: "syncthing/syncthing", platforms: "Windows, macOS, Linux, Android", note: "Syncs between your own devices with no central server." },
    { repo: "haiwen/seafile", platforms: "Self-hosted, apps for desktop and mobile" },
    { repo: "owncloud/ocis", platforms: "Self-hosted, apps for desktop and mobile" },
    { repo: "filebrowser/filebrowser", platforms: WEB },
  ] },
  { slug: "google-photos", name: "Google Photos", kind: "photo backup and search", picks: [
    { repo: "immich-app/immich", platforms: "Self-hosted, Android, iOS" },
    { repo: "photoprism/photoprism", platforms: WEB },
    { repo: "ente-io/ente", platforms: "Web, desktop, mobile, self-hosted" },
    { repo: "LibrePhotos/librephotos", platforms: WEB },
  ] },
  { slug: "todoist", name: "Todoist", kind: "to-do lists", picks: [
    { repo: "johannesjo/super-productivity", platforms: ALL },
    { repo: "go-vikunja/vikunja", platforms: WEB },
    { repo: "tasks/tasks", platforms: "Android" },
    { repo: "donetick/donetick", platforms: WEB },
  ] },
  { slug: "grammarly", name: "Grammarly", kind: "grammar and style checking", picks: [
    { repo: "languagetool-org/languagetool", platforms: "Self-hosted server, browser and editor add-ons" },
    { repo: "Automattic/harper", platforms: "Editors, browser add-on, runs offline", note: "English only." },
    { repo: "errata-ai/vale", platforms: "Command line, editors", note: "A style linter for docs teams; checks rules you write." },
  ] },
  { slug: "postman", name: "Postman", kind: "API testing", picks: [
    { repo: "usebruno/bruno", platforms: DESK, group: "Apps with a window" },
    { repo: "hoppscotch/hoppscotch", platforms: "Web, desktop, self-hosted", group: "Apps with a window" },
    { repo: "Kong/insomnia", platforms: DESK, group: "Apps with a window" },
    { repo: "mountain-loop/yaak", platforms: DESK, group: "Apps with a window" },
    { repo: "requestly/requestly", platforms: "Desktop, browser add-on", group: "Apps with a window" },
    { repo: "darrenburns/posting", platforms: "Terminal", group: "Terminal and command line" },
    { repo: "Orange-OpenSource/hurl", platforms: "Command line", group: "Terminal and command line", note: "Requests and checks live in plain text files, so they run in CI." },
    { repo: "ducaale/xh", platforms: "Command line", group: "Terminal and command line" },
    { repo: "Huachao/vscode-restclient", platforms: "VS Code", group: "Inside your editor" },
  ] },
  { slug: "heroku", name: "Heroku", kind: "app hosting with git push deploys", picks: [
    { repo: "coollabsio/coolify", platforms: "Your own server" },
    { repo: "dokku/dokku", platforms: "Your own server" },
    { repo: "caprover/caprover", platforms: "Your own server" },
    { repo: "Dokploy/dokploy", platforms: "Your own server" },
  ] },
  { slug: "vercel", name: "Vercel", kind: "frontend hosting and previews", picks: [
    { repo: "coollabsio/coolify", platforms: "Your own server" },
    { repo: "Dokploy/dokploy", platforms: "Your own server" },
    { repo: "basecamp/kamal", platforms: "Command line, your own servers" },
    { repo: "opennextjs/opennextjs-cloudflare", platforms: "Cloudflare Workers", note: "Runs Next.js apps on Cloudflare in place of Vercel." },
  ] },
  { slug: "firebase", name: "Firebase", kind: "a backend for apps", picks: [
    { repo: "supabase/supabase", platforms: "Hosted or self-hosted", group: "Full backends" },
    { repo: "appwrite/appwrite", platforms: "Hosted or self-hosted", group: "Full backends" },
    { repo: "nhost/nhost", platforms: "Hosted or self-hosted", group: "Full backends" },
    { repo: "parse-community/parse-server", platforms: "Self-hosted", group: "Full backends" },
    { repo: "kuzzleio/kuzzle", platforms: "Self-hosted", group: "Full backends" },
    { repo: "pocketbase/pocketbase", platforms: "One file on your own server", group: "One file on a server" },
    { repo: "trailbaseio/trailbase", platforms: "One file on your own server", group: "One file on a server" },
    { repo: "instantdb/instant", platforms: "Hosted or self-hosted", group: "Realtime sync, multiplayer and offline", note: "Every query is multiplayer by default, and the app keeps a cache for working offline. A query fetches only the data you ask for." },
    { repo: "pubkey/rxdb", platforms: LIB, group: "Realtime sync, multiplayer and offline", note: "A local-first database: the app reads and writes on the device, keeps working offline, and syncs to a backend you pick." },
    { repo: "neondatabase/electric", platforms: "Self-hosted", group: "Realtime sync, multiplayer and offline", note: "Syncs the parts of a Postgres database each app needs. Sync runs one way, so writes go through your own API." },
    { repo: "hasura/graphql-engine", platforms: "Hosted or self-hosted", group: "An API over your database" },
    { repo: "directus/directus", platforms: "Hosted or self-hosted", group: "An API over your database", note: "Directus uses the Business Source License: free under $5M revenue, and the OSI does not approve the license." },
  ] },
  { slug: "mailchimp", name: "Mailchimp", kind: "newsletters and email campaigns", picks: [
    { repo: "knadh/listmonk", platforms: WEB },
    { repo: "mautic/mautic", platforms: WEB },
    { repo: "pentacent/keila", platforms: WEB },
  ] },
  { slug: "calendly", name: "Calendly", kind: "meeting scheduling", picks: [
    { repo: "calcom/cal.com", platforms: "Hosted or self-hosted" },
    { repo: "alextselegidis/easyappointments", platforms: WEB },
    { repo: "lukevella/rallly", platforms: WEB, note: "Group polls for finding a time, closer to Doodle." },
  ] },
  { slug: "typeform", name: "Typeform", kind: "forms and surveys", picks: [
    { repo: "formbricks/formbricks", platforms: "Hosted or self-hosted" },
    { repo: "JhumanJ/OpnForm", platforms: "Hosted or self-hosted" },
    { repo: "heyform/heyform", platforms: "Hosted or self-hosted" },
    { repo: "LimeSurvey/LimeSurvey", platforms: WEB },
  ] },
  { slug: "loom", name: "Loom", kind: "screen recording and sharing", picks: [
    { repo: "CapSoftware/Cap", platforms: "macOS, Windows" },
    { repo: "obsproject/obs-studio", platforms: DESK, note: "Records and streams; sharing a link needs a separate host." },
    { repo: "ShareX/ShareX", platforms: "Windows" },
  ] },
  { slug: "docusign", name: "DocuSign", kind: "e-signatures", picks: [
    { repo: "documenso/documenso", platforms: "Hosted or self-hosted" },
    { repo: "docusealco/docuseal", platforms: "Hosted or self-hosted" },
    { repo: "OpenSignLabs/OpenSign", platforms: "Hosted or self-hosted" },
  ] },
  { slug: "discord", name: "Discord", kind: "community chat and voice", picks: [
    { repo: "element-hq/element-web", platforms: ALL },
    { repo: "RocketChat/Rocket.Chat", platforms: ALL },
    { repo: "zulip/zulip", platforms: ALL },
    { repo: "spacebarchat/server", platforms: "Self-hosted", note: "Speaks the Discord protocol; still early." },
  ] },
  { slug: "spotify", name: "Spotify", kind: "music streaming from your own library", picks: [
    { repo: "navidrome/navidrome", platforms: "Self-hosted, many Subsonic apps" },
    { repo: "jellyfin/jellyfin", platforms: "Self-hosted, apps for TV, web, mobile" },
    { repo: "koel/koel", platforms: WEB },
    { repo: "ampache/ampache", platforms: WEB },
  ] },
  { slug: "pocket", name: "Pocket", kind: "read-later and bookmarks", picks: [
    { repo: "wallabag/wallabag", platforms: "Self-hosted, apps for mobile and e-readers" },
    { repo: "karakeep-app/karakeep", platforms: "Self-hosted, browser add-ons, mobile" },
    { repo: "linkwarden/linkwarden", platforms: "Hosted or self-hosted" },
    { repo: "sissbruecker/linkding", platforms: WEB },
  ] },
  { slug: "feedly", name: "Feedly", kind: "RSS reading", picks: [
    { repo: "FreshRSS/FreshRSS", platforms: WEB },
    { repo: "miniflux/v2", platforms: WEB },
    { repo: "nkanaev/yarr", platforms: "Desktop or self-hosted" },
    { repo: "yang991178/fluent-reader", platforms: "Windows, macOS, Linux" },
  ] },
  { slug: "obsidian-sync", name: "Obsidian Sync", kind: "syncing an Obsidian vault", picks: [
    { repo: "vrtmrz/obsidian-livesync", platforms: "Obsidian plugin, your own CouchDB" },
    { repo: "remotely-save/remotely-save", platforms: "Obsidian plugin, S3 or cloud drives" },
    { repo: "syncthing/syncthing", platforms: "Windows, macOS, Linux, Android" },
  ] },
  { slug: "raycast", name: "Raycast", kind: "a keyboard launcher", picks: [
    { repo: "Flow-Launcher/Flow.Launcher", platforms: "Windows" },
    { repo: "microsoft/PowerToys", platforms: "Windows", note: "Command Palette and Run are two tools inside PowerToys." },
    { repo: "Ulauncher/Ulauncher", platforms: "Linux" },
  ] },
  { slug: "datadog", name: "Datadog", kind: "monitoring and observability", picks: [
    { repo: "SigNoz/signoz", platforms: "Hosted or self-hosted", group: "Metrics, logs and traces in one" },
    { repo: "openobserve/openobserve", platforms: "Hosted or self-hosted", group: "Metrics, logs and traces in one" },
    { repo: "ClickHouse/ClickStack", platforms: "Hosted or self-hosted", group: "Metrics, logs and traces in one", note: "Formerly HyperDX, built on ClickHouse." },
    { repo: "coroot/coroot", platforms: "Self-hosted", group: "Metrics, logs and traces in one" },
    { repo: "netdata/netdata", platforms: "Self-hosted agent, hosted dashboard", group: "Metrics, logs and traces in one" },
    { repo: "prometheus/prometheus", platforms: "Self-hosted", group: "Metrics and dashboards", note: "Metrics only; pair with Grafana for dashboards." },
    { repo: "grafana/grafana", platforms: "Hosted or self-hosted", group: "Metrics and dashboards" },
    { repo: "VictoriaMetrics/VictoriaMetrics", platforms: "Self-hosted", group: "Metrics and dashboards" },
    { repo: "thanos-io/thanos", platforms: "Self-hosted", group: "Metrics and dashboards", note: "Long-term storage for Prometheus." },
    { repo: "grafana/loki", platforms: "Hosted or self-hosted", group: "Logs" },
    { repo: "VictoriaMetrics/VictoriaLogs", platforms: "Self-hosted", group: "Logs" },
    { repo: "parseablehq/parseable", platforms: "Hosted or self-hosted", group: "Logs" },
    { repo: "jaegertracing/jaeger", platforms: "Self-hosted", group: "Traces and APM" },
    { repo: "apache/skywalking", platforms: "Self-hosted", group: "Traces and APM" },
    { repo: "grafana/tempo", platforms: "Hosted or self-hosted", group: "Traces and APM" },
  ] },
];

export const DEAD: DeadRepo[] = [
  { repo: "opencode-ai/opencode", job: "an AI coding agent in the terminal", notice: "The README says the project moved on and points to Crush, built by the Charm team.", picks: [
    { repo: "charmbracelet/crush", platforms: "Terminal" },
    { repo: "sst/opencode", platforms: "Terminal" },
    { repo: "Aider-AI/aider", platforms: "Terminal" },
  ] },
  { repo: "atom/atom", job: "a code editor", notice: "GitHub archived Atom in December 2022.", picks: [
    { repo: "pulsar-edit/pulsar", platforms: DESK, note: "A community fork of Atom; Atom packages keep working." },
    { repo: "zed-industries/zed", platforms: DESK },
    { repo: "microsoft/vscode", platforms: DESK },
  ] },
  { repo: "request/request", job: "making HTTP requests from Node.js", notice: "The maintainers deprecated request in 2020.", picks: [
    { repo: "axios/axios", platforms: LIB },
    { repo: "sindresorhus/got", platforms: LIB },
    { repo: "sindresorhus/ky", platforms: LIB },
    { repo: "nodejs/undici", platforms: LIB, note: "The engine behind fetch in Node.js." },
  ] },
  { repo: "react/create-react-app", job: "starting a React app", notice: "The React team deprecated Create React App in February 2025.", picks: [
    { repo: "vitejs/vite", platforms: "Build tool" },
    { repo: "vercel/next.js", platforms: "Framework" },
    { repo: "remix-run/react-router", platforms: "Framework" },
  ] },
  { repo: "palantir/tslint", job: "linting TypeScript", notice: "TSLint was deprecated in 2019 in favor of ESLint.", picks: [
    { repo: "typescript-eslint/typescript-eslint", platforms: "ESLint plugin" },
    { repo: "biomejs/biome", platforms: "Command line, editors" },
    { repo: "oxc-project/oxc", platforms: "Command line, editors" },
  ] },
  { repo: "ariya/phantomjs", job: "a headless browser for scripts and tests", notice: "Development stopped in 2018.", picks: [
    { repo: "microsoft/playwright", platforms: LIB },
    { repo: "puppeteer/puppeteer", platforms: LIB },
    { repo: "SeleniumHQ/selenium", platforms: LIB },
  ] },
  { repo: "angular/protractor", job: "end-to-end tests for web apps", notice: "The Angular team ended Protractor in 2023.", picks: [
    { repo: "microsoft/playwright", platforms: LIB },
    { repo: "cypress-io/cypress", platforms: LIB },
    { repo: "webdriverio/webdriverio", platforms: LIB },
  ] },
  { repo: "nativefier/nativefier", job: "wrapping a website as a desktop app", notice: "The owner archived Nativefier in 2023.", picks: [
    { repo: "tw93/Pake", platforms: DESK },
    { repo: "tauri-apps/tauri", platforms: "Framework" },
    { repo: "electron/electron", platforms: "Framework" },
  ] },
  { repo: "adobe/brackets", job: "a code editor for web pages", notice: "Adobe ended Brackets in 2021.", picks: [
    { repo: "phcode-dev/phoenix", platforms: "Web, desktop", note: "Phoenix Code continues Brackets." },
    { repo: "zed-industries/zed", platforms: DESK },
    { repo: "microsoft/vscode", platforms: DESK },
  ] },
  { repo: "enzymejs/enzyme", job: "testing React components", picks: [
    { repo: "testing-library/react-testing-library", platforms: LIB },
    { repo: "vitest-dev/vitest", platforms: LIB },
  ] },
  { repo: "sass/node-sass", job: "compiling Sass in Node.js", notice: "The Sass team deprecated node-sass in 2020 and archived the repo in July 2024.", picks: [
    { repo: "sass/dart-sass", platforms: LIB },
  ] },
  { repo: "vuejs/vuex", job: "state management for Vue", notice: "The README points new apps to Pinia.", picks: [
    { repo: "vuejs/pinia", platforms: LIB },
  ] },
  { repo: "minio/minio", job: "S3-compatible object storage", picks: [
    { repo: "seaweedfs/seaweedfs", platforms: "Self-hosted" },
    { repo: "rustfs/rustfs", platforms: "Self-hosted" },
    { repo: "ceph/ceph", platforms: "Self-hosted", note: "A larger system built for clusters." },
    { repo: "deuxfleurs-org/garage", platforms: "Self-hosted" },
    { repo: "pgsty/silo", platforms: "Self-hosted", note: "A community fork of MinIO's own code." },
    { repo: "versity/versitygw", platforms: "Self-hosted" },
  ] },
  { repo: "mislav/hub", job: "GitHub from the command line", picks: [
    { repo: "cli/cli", platforms: "Command line" },
  ] },
];

export const LICENSED: LicensedRepo[] = [
  { repo: "hashicorp/terraform", title: "Terraform", job: "infrastructure as code", license: "Business Source License 1.1", picks: [
    { repo: "opentofu/opentofu", platforms: "Command line", note: "A fork of Terraform 1.5, the last MPL release." },
    { repo: "pulumi/pulumi", platforms: "Command line" },
  ] },
  { repo: "hashicorp/vault", title: "Vault", job: "secrets management", license: "Business Source License 1.1", picks: [
    { repo: "openbao/openbao", platforms: "Self-hosted", note: "A fork of Vault from the last MPL release.", group: "Secrets servers" },
    { repo: "Infisical/infisical", platforms: "Hosted or self-hosted", note: "MIT core; some enterprise folders use a separate license.", group: "Secrets servers" },
    { repo: "tellerops/teller", platforms: "Command line", group: "Secrets servers", note: "Reads secrets from the stores you already run and hands them to your app." },
    { repo: "getsops/sops", platforms: "Command line", group: "Encrypted files in git" },
    { repo: "FiloSottile/age", platforms: "Command line", group: "Encrypted files in git", note: "File encryption; SOPS can use age keys." },
    { repo: "bitnami/sealed-secrets", platforms: "Kubernetes", group: "Kubernetes" },
    { repo: "external-secrets/external-secrets", platforms: "Kubernetes", group: "Kubernetes", note: "Syncs secrets from an outside store into Kubernetes." },
  ] },
  { repo: "elastic/elasticsearch", title: "Elasticsearch", job: "search and log analytics", license: "AGPL 3.0, SSPL or the Elastic License 2.0", picks: [
    { repo: "opensearch-project/OpenSearch", platforms: "Self-hosted", group: "Search servers" },
    { repo: "meilisearch/meilisearch", platforms: "Hosted or self-hosted", group: "Search servers" },
    { repo: "apache/solr", platforms: "Self-hosted", group: "Search servers" },
    { repo: "vespa-engine/vespa", platforms: "Hosted or self-hosted", group: "Search servers" },
    { repo: "valeriansaliou/sonic", platforms: "Self-hosted", group: "Search servers", note: "A small search index: returns IDs, not documents." },
    { repo: "quickwit-oss/quickwit", platforms: "Self-hosted", group: "Log search and analytics" },
    { repo: "ClickHouse/ClickHouse", platforms: "Hosted or self-hosted", group: "Log search and analytics" },
    { repo: "VictoriaMetrics/VictoriaLogs", platforms: "Self-hosted", group: "Log search and analytics" },
    { repo: "quickwit-oss/tantivy", platforms: LIB, group: "Libraries" },
    { repo: "apache/lucene", platforms: LIB, group: "Libraries", note: "The Java library under Elasticsearch, OpenSearch and Solr." },
  ] },
  { repo: "elastic/kibana", title: "Kibana", job: "dashboards for search and logs", license: "AGPL 3.0, SSPL or the Elastic License 2.0", picks: [
    { repo: "opensearch-project/OpenSearch-Dashboards", platforms: "Self-hosted" },
    { repo: "perses/perses", platforms: "Self-hosted" },
  ] },
  { repo: "redis/redis", title: "Redis", job: "an in-memory key-value store", license: "AGPL 3.0, SSPL or RSALv2", picks: [
    { repo: "valkey-io/valkey", platforms: "Self-hosted", note: "A fork of Redis 7.2, run by the Linux Foundation. Managed versions: Amazon ElastiCache and Google Cloud Memorystore." },
    { repo: "microsoft/garnet", platforms: "Self-hosted" },
    { repo: "apache/kvrocks", platforms: "Self-hosted", note: "Stores data on disk; speaks the Redis protocol." },
  ] },
  { repo: "dragonflydb/dragonfly", title: "Dragonfly", job: "an in-memory key-value store", license: "Dragonfly Source-Available License", picks: [
    { repo: "valkey-io/valkey", platforms: "Self-hosted" },
    { repo: "microsoft/garnet", platforms: "Self-hosted" },
  ] },
  { repo: "mongodb/mongo", title: "MongoDB", job: "a document database", license: "Server Side Public License", picks: [
    { repo: "FerretDB/FerretDB", platforms: "Self-hosted", note: "Speaks the MongoDB protocol on top of PostgreSQL." },
  ] },
  { repo: "n8n-io/n8n", title: "n8n", job: "workflow automation", license: "Sustainable Use License", picks: [
    { repo: "activepieces/activepieces", platforms: WEB, note: "MIT community edition; enterprise folders use a separate license." },
    { repo: "node-red/node-red", platforms: WEB },
    { repo: "huginn/huginn", platforms: WEB },
  ] },
  { repo: "cockroachdb/cockroach", title: "CockroachDB", job: "a distributed SQL database", license: "CockroachDB Software License", picks: [
    { repo: "pingcap/tidb", platforms: "Self-hosted" },
    { repo: "yugabyte/yugabyte-db", platforms: "Self-hosted" },
  ] },
  { repo: "akka/akka-core", title: "Akka", job: "actors for the JVM", license: "Business Source License 1.1", picks: [
    { repo: "apache/pekko", platforms: LIB, note: "A fork of Akka 2.6, the last Apache release." },
  ] },
  { repo: "grafana/grafana", title: "Grafana", job: "dashboards for metrics and logs", license: "AGPL 3.0", picks: [
    { repo: "perses/perses", platforms: "Self-hosted" },
    { repo: "apache/superset", platforms: "Self-hosted", note: "Built for business data more than server metrics." },
  ] },
  { repo: "plausible/analytics", title: "Plausible", job: "privacy-friendly web analytics", license: "AGPL 3.0", picks: [
    { repo: "umami-software/umami", platforms: "Hosted or self-hosted" },
    { repo: "PostHog/posthog", platforms: "Hosted or self-hosted", note: "MIT outside the ee folder; a much larger product." },
  ] },
  { repo: "emqx/emqx", title: "EMQX", job: "an MQTT broker", license: "Business Source License 1.1", picks: [
    { repo: "eclipse-mosquitto/mosquitto", platforms: "Self-hosted" },
    { repo: "nanomq/nanomq", platforms: "Self-hosted" },
  ] },
];

/** What each restrictive license on the permissive-license pages means for a user. */
export const LICENSE_WHY: [match: string, why: string][] = [
  ["Business Source", "The Business Source License allows reading and self-hosting the code, but forbids some commercial uses (usually a competing hosted service) until each release turns into an open license years later. The OSI does not approve the BSL."],
  ["Source-Available", "A source-available license shows the code but limits how companies may use or resell the software. The OSI does not approve the license."],
  ["Server Side", "The SSPL asks anyone who offers the software as a service to publish the source of their whole service stack. MongoDB withdrew the SSPL from OSI review in 2019, and the OSI does not approve the SSPL."],
  ["SSPL", "Users pick one of three licenses. AGPL and SSPL require publishing changes when the software runs as a network service, and the third license restricts hosted offerings."],
  ["Sustainable Use", "The Sustainable Use License allows internal business use and self-hosting, but forbids selling the software or a hosted version of the software. The OSI does not approve the license."],
  ["CockroachDB", "Since late 2024 CockroachDB ships under a proprietary license with a free tier for small companies. The OSI does not approve the license."],
  ["AGPL", "The AGPL is an OSI-approved copyleft license: anyone who runs a modified copy as a network service must share the changed source. Many companies ban AGPL code for that reason."],
];

/** License labels for repos where GitHub only reports "Other", read from each repo's LICENSE file. */
export const LICENSE_LABELS: Record<string, { label: string; osi: "yes" | "no" | "core" }> = {
  "toeverything/AFFiNE": { label: "Open core, mixed", osi: "core" },
  "anyproto/anytype-ts": { label: "Any Source Available 1.0", osi: "no" },
  "outline/outline": { label: "BSL 1.1", osi: "no" },
  "laurent22/joplin": { label: "AGPL-3.0", osi: "yes" },
  "bitwarden/server": { label: "AGPL-3.0 + Bitwarden License", osi: "core" },
  "keepassxreboot/keepassxc": { label: "GPL-2.0 or 3.0", osi: "yes" },
  "mattermost/mattermost": { label: "AGPL-3.0 source, MIT builds", osi: "core" },
  "RocketChat/Rocket.Chat": { label: "MIT core + enterprise folders", osi: "core" },
  "activepieces/activepieces": { label: "MIT core + enterprise folders", osi: "core" },
  "n8n-io/n8n": { label: "Sustainable Use License", osi: "no" },
  "windmill-labs/windmill": { label: "AGPL-3.0 and Apache-2.0 + enterprise", osi: "core" },
  "nocodb/nocodb": { label: "Mixed, see LICENSE", osi: "core" },
  "teableio/teable": { label: "Open core + enterprise folders", osi: "core" },
  "baserow/baserow": { label: "MIT core + premium folders", osi: "core" },
  "plankanban/planka": { label: "PLANKA Community License", osi: "no" },
  "haiwen/seafile": { label: "GPL-2.0", osi: "yes" },
  "photoprism/photoprism": { label: "AGPL-3.0", osi: "yes" },
  "caprover/caprover": { label: "Apache-2.0", osi: "yes" },
  "Dokploy/dokploy": { label: "Apache-2.0 + proprietary folder", osi: "core" },
  "mautic/mautic": { label: "GPL-3.0", osi: "yes" },
  "formbricks/formbricks": { label: "Open core + enterprise folders", osi: "core" },
  "OpnForm/OpnForm": { label: "Open core + enterprise folder", osi: "core" },
  "LimeSurvey/LimeSurvey": { label: "GPL-2.0", osi: "yes" },
  "CapSoftware/Cap": { label: "Mixed, see LICENSE", osi: "core" },
  "OpenSignLabs/OpenSign": { label: "AGPL-3.0 + one closed folder", osi: "core" },
  "Ulauncher/Ulauncher": { label: "GPL-3.0", osi: "yes" },
  "SigNoz/signoz": { label: "Open core + enterprise folders", osi: "core" },
  "charmbracelet/crush": { label: "FSL-1.1-MIT", osi: "no" },
  "pulsar-edit/pulsar": { label: "MIT", osi: "yes" },
  "zed-industries/zed": { label: "GPL-3.0, AGPL-3.0 and Apache-2.0", osi: "yes" },
  "date-fns/date-fns": { label: "MIT", osi: "yes" },
  "Infisical/infisical": { label: "MIT core + enterprise folders", osi: "core" },
  "meilisearch/meilisearch": { label: "MIT core + BSL enterprise", osi: "core" },
  "yugabyte/yugabyte-db": { label: "Apache-2.0 core + Polyform parts", osi: "core" },
  "ceph/ceph": { label: "LGPL-2.1 or 3.0", osi: "yes" },
  "PostHog/posthog": { label: "MIT core + enterprise folder", osi: "core" },
  "eclipse-mosquitto/mosquitto": { label: "EPL-2.0 or BSD-3-Clause", osi: "yes" },
  "hashicorp/terraform": { label: "BSL 1.1", osi: "no" },
  "hashicorp/vault": { label: "BSL 1.1", osi: "no" },
  "elastic/elasticsearch": { label: "AGPL-3.0, SSPL or ELv2", osi: "core" },
  "elastic/kibana": { label: "AGPL-3.0, SSPL or ELv2", osi: "core" },
  "redis/redis": { label: "AGPL-3.0, SSPL or RSALv2", osi: "core" },
  "dragonflydb/dragonfly": { label: "Dragonfly Source-Available", osi: "no" },
  "mongodb/mongo": { label: "SSPL 1.0", osi: "no" },
  "cockroachdb/cockroach": { label: "CockroachDB Software License", osi: "no" },
  "akka/akka-core": { label: "BSL 1.1", osi: "no" },
  "emqx/emqx": { label: "BSL 1.1", osi: "no" },
};
