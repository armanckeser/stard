// /alternatives/repo/minio/minio/: five MinIO alternatives, installed and measured on December 14, 2026.
// Every number comes from that run (the compose file, S3 check and seeding script are in s3/).
import type { Tested } from "./render.ts";

const shot = (file: string, alt: string, caption: string) => ({ src: `/alternatives/minio/${file}.webp`, width: 1280, height: 800, alt, caption });
const all = { state: "yes", text: "6 of 6" } as const;

export const minio: Tested = {
  title: "MinIO alternatives tested: RustFS, SeaweedFS, Garage (2026)",
  description: "MinIO is archived. We ran RustFS, SeaweedFS, Garage, Silo and Versity S3 Gateway on one machine: RAM, setup time, an S3 check, and an rclone move of 3,000 files.",
  h1: "MinIO alternatives, tested: five S3 servers we ran and measured",
  sub: "We ran five on one laptop on December 14, 2026, with the same S3 check and the same 3,000-file bucket to migrate.",
  picks: [
    { when: "You want MinIO back, console included", pick: "<a href=\"#silo\">Silo</a>. A community fork of MinIO's own code. Passed all six checks and took our bucket in 6.9 seconds." },
    { when: "You want a newer project under Apache 2.0", pick: "<a href=\"#rustfs\">RustFS</a>. A full web console, and all six checks passed. The slowest migration here: 17.5 seconds." },
    { when: "You want the smallest server for a home lab", pick: "<a href=\"#garage\">Garage</a>. 22 MB of RAM idle. No bucket versioning, and keys and buckets are set up from the command line." },
    { when: "Your files already sit on a disk or NAS", pick: "<a href=\"#versity-s3-gateway\">Versity S3 Gateway</a>. Serves a plain folder over S3. 20 MB idle, and all six checks passed." },
    { when: "You plan to grow past one server", pick: "<a href=\"#seaweedfs\">SeaweedFS</a>. Built for many servers and many small files. Used the most RAM under load in our run: 1.4 GB." },
  ],
  surprise: "We could not download MinIO's own Docker images. On December 14, 2026, <code>docker pull minio/minio</code> failed with \"repository does not exist\", and <code>quay.io/minio/minio</code> refused the pull too, so a compose file that names <code>minio/minio</code> failed to start for us. For the bucket we migrated from, we ran Silo, which is built from the MinIO code.",
  stay: "The <a href=\"https://github.com/minio/minio\">minio/minio</a> repo was archived on April 25, 2026, and the README points to AIStor, the company's commercial product, which we did not test. A MinIO server you already run keeps working, but upstream ships no more releases or fixes. Our guide to <a href=\"/guides/find-alternative-to-archived-github-repo/\">replacing an archived repo</a> shows how we found these five.",
  tableTitle: "Which one to pick",
  columns: ["License", "RAM, idle", "RAM, under load", "S3 check", "First write", "Moving 3,000 files"],
  tools: [
    {
      repo: "rustfs/rustfs", name: "RustFS", version: "1.0.7", license: "Apache 2.0", install: "https://docs.rustfs.com/installation/docker/",
      cells: ["Apache 2.0", { mb: 119 }, { mb: 358, bar: true }, all, { seconds: 2.0 }, { seconds: 17.5 }],
      verdict: "The closest new project to MinIO, with a console to match.",
      image: shot("rustfs", "RustFS's Buckets page: 1.7 GiB and 3,004 objects across three buckets, with the migrated bucket at 3,000 objects and 719.8 MiB.", "RustFS after the test. The migrated bucket shows the same 3,000 objects and 719.8 MiB that rclone counted."),
      body: [
        "One container with three environment variables passed every check. The console opens on a bucket list with a size chart, plus pages for users, policies, replication and encryption keys.",
        "RustFS sat at 119 MB idle and peaked at 358 MB. Copying our bucket took 17.5 seconds, the slowest of the five, while the others took 7 to 10. That is one run each, so read the gap as a hint.",
      ],
      annoyance: "Opening the console port in a browser gave a 403 Forbidden page. The console lives at <code>/rustfs/console/</code> on that port.",
    },
    {
      repo: "seaweedfs/seaweedfs", name: "SeaweedFS", version: "4.57", license: "Apache 2.0", install: "https://github.com/seaweedfs/seaweedfs/wiki/Amazon-S3-API",
      cells: ["Apache 2.0", { mb: 83 }, { mb: 1411, bar: true }, all, { seconds: 12.3 }, { seconds: 8.4 }],
      verdict: "Built to grow past one server, and the hungriest of the five under load.",
      image: shot("seaweedfs", "The SeaweedFS master page: cluster status with a 1024 MB volume size limit, 25 volumes on one data center and rack, and system stats.", "The page on SeaweedFS's master port shows volumes and free slots. Buckets and files live on the filer's own page."),
      body: [
        "A single <code>weed server -s3</code> command runs four parts in one container: the master, a volume server, the filer and the S3 gateway. That is why the first write took 12.3 seconds, the slowest start here. All six checks passed, versioning included.",
        "Memory was 83 MB idle and climbed to 1.4 GB during the 1 GB upload and the migration, while the other four stayed under 500 MB. SeaweedFS packs small files into large volume files, a design aimed at many servers and billions of files, and a one-laptop test can't show that side.",
      ],
      annoyance: "Access keys live in a JSON file you write and mount yourself. The web page on the master port shows volumes and no buckets, so browsing files means opening the filer's page on another port.",
    },
    {
      repo: "deuxfleurs-org/garage", name: "Garage", version: "2.6.0", license: "AGPL 3.0", install: "https://garagehq.deuxfleurs.fr/documentation/quick-start/",
      cells: ["AGPL 3.0", { mb: 22 }, { mb: 153, bar: true }, { state: "some", text: "5 of 6, no versioning" }, { seconds: 5.8 }, { seconds: 9.7 }],
      verdict: "The smallest of the five, made for a few machines at home, with no versioning.",
      image: shot("garage", "Terminal output: garage status lists one healthy node on version 2.6.0, garage bucket info says the migrated bucket holds 1 object of 1.9 kB, and rclone size counts 3,000 objects and 719.8 MiB in the same bucket.", "Garage ships no web interface, so here is the command line. Minutes after the copy, Garage still counted 1 object in a bucket that rclone listed with 3,000."),
      body: [
        "Garage needs a short config file and then a few commands before the first write: give the node a zone and a capacity, apply that layout, create a key, then create each bucket and let the key use the bucket. We timed all nine commands for our three buckets, and the first write still landed 5.8 seconds after start.",
        "Memory was 22 MB idle and 153 MB at the peak. Five of the six checks passed. Turning on versioning returned \"NotImplemented\", so Garage can't keep old copies of a file for you.",
      ],
      annoyance: "<code>garage bucket info</code> said the migrated bucket held 1 object of 1.9 kB, minutes after rclone had copied all 3,000 files. A listing through S3 showed every file, so trust a listing over those counters right after a big copy.",
    },
    {
      repo: "pgsty/silo", name: "Silo", version: "RELEASE.2026-12-07", license: "AGPL 3.0", install: "https://silo.pgsty.com/compatibility/migration/",
      cells: ["AGPL 3.0", { mb: 105 }, { mb: 494, bar: true }, all, { seconds: 2.1 }, { seconds: 6.9 }],
      verdict: "MinIO's own code and console, kept alive by a community fork.",
      image: shot("silo", "The Silo console's object browser for the migrated bucket: 719.8 MiB and 3,000 objects, with folders d0 to d17 listed.", "Silo's console looks like the MinIO console people remember, because the code comes from MinIO."),
      body: [
        "Silo is a fork of MinIO maintained by Pigsty, a PostgreSQL distribution that keeps database backups on Silo. Silo starts with the same <code>server /data</code> command and the same <code>MINIO_ROOT_USER</code> settings, and the full web console is back. Every check passed, and the first write landed 2.1 seconds after start.",
        "The migration was the fastest of the five at 6.9 seconds, and memory peaked at 494 MB. Pigsty publishes a <a href=\"https://silo.pgsty.com/compatibility/migration/\">migration guide</a> for moving an existing MinIO setup across.",
      ],
      annoyance: "Silo is a young fork with a small following: 5,021 stars on GitHub against MinIO's 61,207. The license is AGPL 3.0, as MinIO's was, so any license worries you had about MinIO carry over.",
    },
    {
      repo: "versity/versitygw", name: "Versity S3 Gateway", version: "1.12.0", license: "Apache 2.0", install: "https://github.com/versity/versitygw/wiki/Quickstart",
      cells: ["Apache 2.0", { mb: 20 }, { mb: 165, bar: true }, all, { seconds: 1.8 }, { seconds: 7.7 }],
      verdict: "Turns a plain folder into S3, with the lowest idle RAM of the five.",
      image: shot("versitygw", "The Versity gateway web interface: a Buckets page listing check, migrated and vers, each owned by the test key, with Dashboard and Explorer links on the left.", "Versity's optional web interface, with buckets and a file explorer."),
      body: [
        "Versity's gateway serves an ordinary directory over S3, so the files stay on disk as normal files. Versioning needs a second directory, set with <code>--versioning-dir</code>, and with that all six checks passed.",
        "Memory was 20 MB idle and 165 MB at the peak, and the first write landed 1.8 seconds after start, the quickest of the five.",
      ],
      annoyance: "In Docker, the web interface pointed the browser at the container's internal address, which the browser can't reach. We had to publish the S3 port and pass <code>--webui-gateways http://localhost:19032</code>.",
    },
  ],
  sections: [{ id: "moving-off-minio", title: "Moving off MinIO", html: `<p>Copy each bucket with rclone, then compare. rclone reads both servers over S3, so the same two commands work for every server on this page. We used <code>rclone sync</code> into empty buckets; <code>copy</code> is the safer choice for you, because <code>sync</code> deletes anything in the new bucket that the old bucket lacks. Set up two remotes named <code>old</code> and <code>new</code> with <code>rclone config</code>, type <code>s3</code>, then run:</p>
<pre><code>rclone copy old:photos new:photos --transfers 16 --checkers 16 --progress
rclone check old:photos new:photos --one-way</code></pre>
<p>On our 3,000 files, <code>rclone check</code> printed "0 differences found" and "3000 matching files" for all five servers. The check compares MD5 sums where both sides have one. A file that was uploaded in parts has no plain MD5 on S3, so rclone compares only the size and says so in the summary. Add <code>--download</code> to compare every byte, at the cost of reading everything again.</p>
<p>rclone copies objects and nothing else. Users, access keys, bucket policies, lifecycle rules and older versions in a versioned bucket stay behind, so set those up again on the new server. Keep the old server running until the check comes back clean.</p>` }],
  tableNote: "One run per tool on one laptop. Less RAM is better. Idle RAM is the median of 10 readings taken a minute after start, and RAM under load is the highest reading during the S3 check and the migration. \"First write\" counts from <code>docker compose up</code>, with the image already downloaded, until a bucket accepts a file. For Garage that includes the setup commands. \"Moving 3,000 files\" is <code>rclone sync</code> of 720 MiB, and <code>rclone check</code> found every file matching on all five.",
  untested: {
    "ceph/ceph": "S3 through the RADOS Gateway on a Ceph cluster. Built for many machines, so a test on one laptop would not be fair.",
  },
  method: `<p>Every server ran as one container in Docker Engine 26.1.4 (Docker Desktop on Windows 11) on a laptop with a Ryzen 7 5800H, capped at 2 GB of memory, one server at a time, on December 14, 2026. Each started from an empty volume with the image already downloaded.</p>
<p>The S3 check is one Python script using boto3, the same for all five: put and get a 1 MB file, list 25 keys in pages of 10, upload and download a 1 GiB file in 16 parts and compare MD5 sums, fetch a file through a presigned URL, keep two versions of a file in a versioned bucket and read the older version, then delete a single file and a batch of 25.</p>
<p>For the migration we filled a bucket with 3,000 files in 37 folders, 720 MiB in all: 2,000 files from 1 to 16 KB, 900 from 16 KB to 1 MB and 100 from 1 to 4 MB. MinIO's images no longer download, so the source server was Silo, running beside each server under test. <code>rclone sync</code> with 16 transfers copied the bucket, and <code>rclone check</code> compared every file. Memory comes from <code>docker stats</code>. The <a href="https://github.com/armanckeser/stard/tree/main/scripts/alternatives/tested/s3">compose file, S3 check and seeding script</a> are on GitHub.</p>
<p>This is one run per tool, on one machine, with one small data set. We can't tell you how any of them behaves across several servers, with a failing disk, or with a petabyte.</p>`,
};
