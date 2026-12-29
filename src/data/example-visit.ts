import type { Player } from "@/lib/run";
import type { ClassId } from "../../server/character";

// What the front page shows until a username is typed: one account as it read on 2026-12-29, kept
// here so a first visit asks GitHub and the Worker for nothing. Its links open today's numbers.

const player: Player = {
  "login": "armanckeser",
  "avatarUrl": "https://avatars.githubusercontent.com/u/15313331?s=96&u=f5da0102b6425a1334b67e97197a4ad967e84073&v=4",
  "character": {
    "name": "armanckeser",
    "klass": "rookie",
    "motto": "",
    "look": {
      "skin": "#ecc09c",
      "hair": "bun",
      "hairColor": "#1d1b1a",
      "top": "jacket",
      "topColor": "#2f5a94",
      "beard": "full",
      "glasses": "none",
      "hat": "none",
      "headphones": "no"
    },
    "level": 45
  },
  "team": [
    {
      "fullName": "browser-use/browser-use",
      "description": "Stealth browser infrastructure for AI agents.",
      "language": "Python",
      "color": "#3572A5",
      "avatarUrl": "https://avatars.githubusercontent.com/u/192012301?s=192&v=4",
      "stars": 124592,
      "contributors": 358,
      "commits": 11238,
      "age": 2,
      "health": 9.5,
      "type": "data",
      "weakness": "apps",
      "resistance": "systems",
      "level": 100,
      "hp": 159,
      "attack": 119,
      "defense": 105,
      "speed": 119,
      "moves": [
        {
          "name": "Batch Job",
          "power": 1,
          "damage": 55
        },
        {
          "name": "Star Storm",
          "power": 1.6,
          "damage": 90
        }
      ],
      "shiny": false,
      "home": false,
      "retired": false,
      "perk": false,
      "wildcard": true,
      "card": {
        "fullName": "browser-use/browser-use",
        "type": "data",
        "sets": [
          "data",
          "llm",
          "ai-agents"
        ],
        "rarity": 4,
        "hp": 159,
        "attack": 119,
        "guard": 105,
        "speed": 119,
        "range": 3,
        "ability": "breaking-change",
        "shiny": false,
        "age": 2,
        "quiet": false
      }
    },
    {
      "fullName": "emilkowalski/skills",
      "description": "Skills for Designers and Engineers.",
      "language": "Markdown",
      "color": "#083fa1",
      "avatarUrl": "https://avatars.githubusercontent.com/u/36730035?s=192&u=69c312e149b729bfdc20064326e7670730e599e4&v=4",
      "stars": 68244,
      "contributors": 5,
      "commits": 94,
      "age": 0,
      "health": 6.5,
      "type": "docs",
      "weakness": null,
      "resistance": null,
      "level": 97,
      "hp": 155,
      "attack": 118,
      "defense": 110,
      "speed": 117,
      "moves": [
        {
          "name": "Read the Docs",
          "power": 1,
          "damage": 55
        },
        {
          "name": "Star Storm",
          "power": 1.6,
          "damage": 85
        }
      ],
      "shiny": false,
      "home": false,
      "retired": false,
      "perk": false,
      "wildcard": true,
      "card": {
        "fullName": "emilkowalski/skills",
        "type": "docs",
        "sets": [
          "docs",
          "agent-skills",
          "animation"
        ],
        "rarity": 3,
        "hp": 155,
        "attack": 118,
        "guard": 110,
        "speed": 117,
        "range": 3,
        "ability": "rubber-duck",
        "shiny": false,
        "age": 0,
        "quiet": false
      }
    },
    {
      "fullName": "DeusData/codebase-memory-mcp",
      "description": "Local code intelligence for developers and AI agents. Connect code, docs and infrastructure in a persistent graph, with CBM Lens, MCP tools, agent integrations and change-aware test selection.",
      "language": "C",
      "color": "#555555",
      "avatarUrl": "https://avatars.githubusercontent.com/u/81762164?s=192&v=4",
      "stars": 50382,
      "contributors": 294,
      "commits": 7316,
      "age": 0,
      "health": 8.7,
      "type": "systems",
      "weakness": "data",
      "resistance": "scripts",
      "level": 94,
      "hp": 159,
      "attack": 118,
      "defense": 96,
      "speed": 117,
      "moves": [
        {
          "name": "Bare Metal",
          "power": 1,
          "damage": 55
        },
        {
          "name": "Ship It",
          "power": 1.6,
          "damage": 85
        }
      ],
      "shiny": false,
      "home": false,
      "retired": false,
      "perk": false,
      "wildcard": true,
      "card": {
        "fullName": "DeusData/codebase-memory-mcp",
        "type": "systems",
        "sets": [
          "systems",
          "claude-code",
          "code-analysis"
        ],
        "rarity": 3,
        "hp": 159,
        "attack": 118,
        "guard": 96,
        "speed": 117,
        "range": 1,
        "ability": "stale-bot",
        "shiny": false,
        "age": 0,
        "quiet": false
      }
    }
  ]
};
const klass: ClassId = "collector";

export const EXAMPLE = {
  player,
  dead: 13,
  early: { fullName: "macro-inc/macro", then: 83, now: 7272 },
  year: { year: 2026, klass },
};
